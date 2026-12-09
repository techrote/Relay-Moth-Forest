#!/usr/bin/env python3
"""Independently retrieve the uploaded Actions wrapper and verify its inner ZIP.

The GitHub credential is sent only to api.github.com. The signed artifact
redirect is followed in a fresh request without an Authorization header.
"""
from pathlib import Path, PurePosixPath
import argparse, hashlib, json, os, shutil, urllib.error, urllib.request, zipfile


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as src:
        for chunk in iter(lambda:src.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo',required=True);p.add_argument('--artifact-id',type=int,required=True)
    p.add_argument('--run-id',type=int,required=True);p.add_argument('--out',type=Path,required=True)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    token=os.environ['GH_TOKEN']
    base='https://api.github.com/repos/'+a.repo+'/actions/artifacts/'+str(a.artifact_id)
    def request(url):return urllib.request.Request(url,headers={'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'})
    with urllib.request.urlopen(request(base)) as response:meta=json.load(response)
    assert not meta['expired'] and meta['workflow_run']['id']==a.run_id
    opener=urllib.request.build_opener(NoRedirect)
    try:
        response=opener.open(request(base+'/zip'))
    except urllib.error.HTTPError as e:
        if e.code not in {301,302,303,307,308}:raise
        signed=e.headers['Location'];assert signed.startswith('https://')
        response=urllib.request.urlopen(signed)
    wrapper=a.out/'downloaded-actions-wrapper.zip'
    with response, wrapper.open('wb') as target:shutil.copyfileobj(response,target,1024*1024)
    wrapper_hash=digest(wrapper)
    if meta.get('digest'):assert meta['digest']=='sha256:'+wrapper_hash
    unpacked=a.out/'uploaded-files';unpacked.mkdir()
    with zipfile.ZipFile(wrapper) as z:
        names=z.namelist();seen=set()
        for name in names:
            q=PurePosixPath(name)
            assert not q.is_absolute() and '..' not in q.parts and '\\' not in name and ':' not in name
            assert name.casefold() not in seen;seen.add(name.casefold())
        assert z.testzip() is None
        z.extractall(unpacked)
    inner=list(unpacked.rglob('Relay-Moth-Forest-Living-002-Windows.zip'));assert len(inner)==1
    inner=inner[0];sha_file=inner.with_suffix('.zip.sha256')
    expected=sha_file.read_text().split()[0];assert digest(inner)==expected
    result={'schema':'relay-moth-artifact-download/v1','artifact_id':a.artifact_id,'run_id':a.run_id,
      'artifact_name':meta['name'],'wrapper_bytes':wrapper.stat().st_size,'wrapper_sha256':wrapper_hash,
      'inner_zip':str(inner),'inner_bytes':inner.stat().st_size,'inner_sha256':expected,
      'wrapper_members':names,'wrapper_crc_passed':True,'independent_download':True}
    (a.out/'download-receipt.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))


if __name__=='__main__':main()
