#!/usr/bin/env python3
"""Real Chromium F2 authoring, transactional project save/reopen and F8 downloads.

All authoring mutations use real palette, pointer, inspector and toolbar events.
The original checkout is read-only: the production localhost server saves an
isolated snapshot. Production WebGL2, editor, identities and validation execute.
Only requestAnimationFrame scheduling is held; screenshots explicitly render
the production game and editor overlay. This is not physical GPU qualification.
"""
from pathlib import Path
import argparse
import hashlib
import json
import re
import subprocess
import tempfile
import time

from living_forest_browser import server_snapshot

ROOT = Path(__file__).resolve().parents[2]
SNAPSHOT = r"""()=>({
  room:game.room.key,
  environment:structuredClone(game.maps.rooms[game.room.key].environment||null),
  selected:rmfEditor.selection.map(x=>({type:x.type,id:x.id,tile:x.tile})),
  invalidation:rmfEditor.getInvalidationDiagnostics(),
  staticUploads:game.renderer.backgroundUploadCalls||0,
  staticBytes:game.renderer.backgroundUploadBytes||0,
  bgKey:game.bgKey,
  life:game.forestLife.snapshot(),
  completed:[...game.state.completed],
  errors:game.frameErrorCount||0,
  dirty:rmfEditor.dirtyInfo(),
  status:document.querySelector('#editorStatus').textContent
})"""


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def source_identity(root):
    paths = [p for p in root.iterdir() if p.is_file() and p.suffix in {'.js', '.json', '.css', '.html', '.py'}]
    paths += [root/'tests/current/living_forest_editor_browser.py', root/'tests/current/living_forest_browser.py']
    return {p.relative_to(root).as_posix(): digest(p) for p in sorted(set(paths)) if p.is_file()}


class EditorRun:
    def __init__(self, page, out, result):
        self.page, self.out, self.result = page, out, result
        self.checks = []
        self.capture_bytes = {}
        self.before = None

    def check(self, condition, name, detail=None):
        self.checks.append({'name': name, 'passed': bool(condition), **({'detail': detail} if detail is not None else {})})
        if not condition:
            raise AssertionError(name + (': ' + repr(detail) if detail is not None else ''))

    def snapshot(self):
        return self.page.evaluate(SNAPSHOT)

    def render(self):
        return self.page.evaluate("""()=>{
          game.render(performance.now());rmfEditor.renderOverlay();game.renderer.gl.finish();
          const error=game.renderer.gl.getError();if(error)throw Error('Editor qualification WebGL error '+error);
          return {faults:game.frameErrorCount||0,renderer:[game.renderer.nativeW,game.renderer.nativeH]};
        }""")

    def capture(self, name):
        self.render()
        self.capture_bytes[name+'.png'] = self.page.screenshot(animations='disabled')
        print('CAPTURE', name, len(self.capture_bytes[name+'.png']), flush=True)

    def screen(self, x, y):
        box = self.page.locator('#editorOverlay').bounding_box()
        if not box:
            raise AssertionError('Editor overlay not visible')
        return box['x'] + x / 640 * box['width'], box['y'] + y / 360 * box['height']

    def canvas_click(self, x, y, modifiers=()):
        sx, sy = self.screen(x, y)
        for modifier in modifiers:
            self.page.keyboard.down(modifier)
        try:
            self.page.mouse.click(sx, sy)
        finally:
            for modifier in reversed(modifiers):
                self.page.keyboard.up(modifier)

    def move_cursor(self, x, y):
        self.page.mouse.move(*self.screen(x, y))

    def create(self, palette_title, field, tile):
        previous = self.snapshot()['environment'] or {}
        old_ids = {x['id'] for x in previous.get(field, [])}
        self.page.locator('#editorPaletteGrid button[title="'+palette_title+'"]').click()
        self.check(self.page.evaluate('rmfEditor.tool') == 'brush', palette_title+' chooses the real brush')
        self.canvas_click(tile[0]*16+8, tile[1]*16+8)
        added = [x for x in self.snapshot()['environment'][field] if x['id'] not in old_ids]
        self.check(len(added) == 1, palette_title+' created exactly one authored placement', added)
        self.check(added[0]['tile'] == tile, palette_title+' uses the mouse-selected tile')
        return added[0]['id']

    def select(self, kind, object_id, add=False):
        self.page.locator('[data-editor-tool="object"]').click()
        # Choose a genuine hit point, without changing selection or map authority.
        point = self.page.evaluate("""({type,id})=>{
          const items=rmfEditor.collectItems(),item=items.find(x=>x.type===type&&x.id===id);
          if(!item)throw Error('Missing authored item '+id);
          const [x,y]=game.room.center(item.tile),points=[{x,y}];
          for(let dy=-6;dy<=6;dy+=3)for(let dx=-6;dx<=6;dx+=3)points.push({x:x+dx,y:y+dy});
          for(const p of points){const hit=RelayEditorPolicy.pick(items,p,'object');if(hit?.type===type&&hit.id===id)return p;}
          throw Error('No unobscured normal object hit for '+id);
        }""", {'type': kind, 'id': object_id})
        self.canvas_click(point['x'], point['y'], ['Shift'] if add else [])
        selected = self.snapshot()['selected']
        self.check(any(x['type'] == kind and x['id'] == object_id for x in selected), 'Pointer selected '+kind+' '+object_id)
        if not add:
            self.check(len(selected) == 1, 'Single selection stays singular')

    def property(self, key, value, select=False):
        control = self.page.locator('[data-editor-property="'+key+'"]')
        self.check(control.count() == 1, 'Inspector exposes '+key)
        if select:
            control.select_option(str(value))
        else:
            control.fill(str(value))
            control.press('Enter')
        self.check(not self.page.evaluate('!!rmfEditor.inspectorEdit'), 'Inspector '+key+' commits its transaction')

    def assert_no_static_edit_uploads(self, label):
        now = self.snapshot()
        self.check(now['staticUploads'] == self.before['staticUploads'], label+': zero static texture upload calls', {'before': self.before['staticUploads'], 'after': now['staticUploads']})
        self.check(now['staticBytes'] == self.before['staticBytes'], label+': zero static texture upload bytes')
        self.check(now['bgKey'] == self.before['bgKey'], label+': static cache signature unchanged')
        for key in ['static', 'water', 'foliage']:
            self.check(now['invalidation']['counters'][key] == self.before['invalidation']['counters'][key], label+': no '+key+' rebuild')
        self.check(now['errors'] == 0, label+': no runtime faults')

    def author(self):
        page = self.page
        self.check(page.evaluate('game.room.key') == 'quiet_nest', 'Fresh game opens Quiet Nest')
        self.check(page.evaluate('game.state.completed.size') == 0, 'Fresh game has no injected progression')
        if page.locator('#storyModal').is_visible():
            page.keyboard.press('Enter')
        page.keyboard.press('F2')
        self.check(page.locator('#wysiwygEditor').is_visible(), 'F2 opens the actual editor')
        page.locator('[data-editor-category="forest"]').click()
        self.check(page.locator('#editorPaletteGrid [data-kind="machine"]').count() == 9, 'Machine palette available')
        self.check(page.locator('#editorPaletteGrid [data-kind="resident"]').count() == 6, 'Resident palette available')
        self.check(page.locator('#editorPaletteGrid [data-kind="habitat"]').count() == 8, 'Habitat palette available')
        self.render()
        self.before = self.snapshot()
        self.check(self.before['environment'] is None, 'Quiet Nest starts without injected forest placements')
        tiles = [[17, 8], [17, 10], [19, 10], [22, 8], [22, 10], [24, 10]]
        clear = page.evaluate('tiles=>tiles.map(t=>game.room.centerClear(t))', tiles)
        self.check(all(clear), 'Authoring and copy locations are clear in production collision', list(zip(tiles, clear)))
        self.capture('01-palette')

        machine = self.create('Nursery', 'nodes', tiles[0])
        self.select('machine', machine)
        self.property('kind', 'pump', select=True)
        self.property('sprite', 'forest_pump_house', select=True)
        self.property('initial_state', 'dormant', select=True)
        self.check(not self.snapshot()['life']['nodes'][0]['active'], 'Unbound dormant state appears in live simulation')
        self.property('initial_state', 'restored', select=True)
        self.check(self.snapshot()['life']['nodes'][0]['active'], 'Unbound restoration appears in live simulation')
        self.property('scale', '0.9')
        self.capture('02-machine-inspector')

        resident = self.create('Gardener resident', 'residents', tiles[1])
        self.select('resident', resident)
        self.property('profile', 'mechanic', select=True)
        variants = page.evaluate('Object.keys(game.art.roles.robot_variants)')
        variant = 'ivy' if 'ivy' in variants else next(v for v in variants if v != 'cream')
        self.property('variant', variant, select=True)
        self.property('name', 'Browser Mechanic')
        self.property('work_node', machine, select=True)
        self.capture('03-resident-inspector')

        habitat = self.create('Rabbit habitat', 'habitats', tiles[2])
        self.select('habitat', habitat)
        self.property('kind', 'moth', select=True)
        self.property('node', machine, select=True)
        self.property('variety', 'ripple', select=True)
        self.property('count', '5')
        self.check(self.snapshot()['environment']['habitats'][0]['count'] == 5, 'Count property changes authored habitat')
        page.locator('#editorUndo').click()
        self.check(self.snapshot()['environment']['habitats'][0]['count'] == 3, 'Real UNDO restores prior habitat count')
        page.locator('#editorRedo').click()
        self.check(self.snapshot()['environment']['habitats'][0]['count'] == 5, 'Real REDO restores modified habitat count')
        self.check(len(self.snapshot()['life']['moths']) == 5, 'Live population follows inspector and history')
        self.capture('04-authored-environment')

        self.select('machine', machine)
        self.select('resident', resident, add=True)
        self.select('habitat', habitat, add=True)
        self.check(len(self.snapshot()['selected']) == 3, 'Shift-click selects the three authored object types')
        page.locator('#editorCopy').click()
        self.check(page.evaluate('rmfEditor.clipboard.items.length') == 3, 'COPY captures full authored group')
        self.move_cursor(22*16+8, 8*16+8)
        page.keyboard.press('Control+v')
        current = self.snapshot()
        env = current['environment']
        self.check(all(len(env[k]) == 2 for k in ['nodes', 'residents', 'habitats']), 'Actual paste creates one independent group')
        self.check(len(current['selected']) == 3, 'Pasted group remains selected')
        copied_machine = next(x for x in env['nodes'] if x['id'] != machine)
        copied_resident = next(x for x in env['residents'] if x['id'] != resident)
        copied_habitat = next(x for x in env['habitats'] if x['id'] != habitat)
        self.check(copied_resident['work_node'] == copied_machine['id'], 'Copied resident reference remaps to copied machine')
        self.check(copied_habitat['node'] == copied_machine['id'], 'Copied habitat reference remaps to copied machine')
        all_ids = [x['id'] for k in ['nodes', 'residents', 'habitats'] for x in env[k]]
        self.check(len(set(all_ids)) == 6, 'All six persistent IDs are unique')
        self.check(copied_machine['tile'] == tiles[3] and copied_resident['tile'] == tiles[4] and copied_habitat['tile'] == tiles[5], 'Group paste keeps relative placement at cursor')
        self.check(current['completed'] == [], 'Authoring ambient content does not complete story objectives')
        self.assert_no_static_edit_uploads('All environment creation, properties, history and copy')
        self.capture('05-group-copy')
        self.result['authored'] = {'original_ids': [machine, resident, habitat], 'copied_ids': [copied_machine['id'], copied_resident['id'], copied_habitat['id']], 'environment': env, 'robot_variant': variant, 'snapshot': current}
        return env

    def save_and_reopen(self, runtime, original_map_bytes, expected_env):
        page = self.page
        self.check(bool(re.search(r'\b0E\b', page.locator('#editorValidationState').inner_text())), 'Semantic validation has zero errors', page.locator('#editorValidationState').inner_text())
        self.check(page.locator('#editorSave').inner_text() == 'SAVE TO PROJECT', 'Normal save has no validation override')
        with page.expect_response(lambda r: r.url.endswith('/__editor/save_maps') and r.request.method == 'POST', timeout=30000) as response_event:
            page.locator('#editorSave').click()
        response = response_event.value
        reply = response.json()
        self.check(response.ok and reply.get('ok') is True, 'Production save endpoint confirms committed map', reply)
        page.wait_for_function('!rmfEditor.saveInFlight', timeout=30000)
        self.check(not self.snapshot()['dirty']['project'], 'Successful project save establishes clean baseline')
        backup_name = reply.get('backup', '')
        self.check(bool(re.fullmatch(r'relay_moth_maps-\d{8}-\d{6}-.+\.json', backup_name)), 'Backup uses timestamped unique filename', backup_name)
        backup = runtime/'editor_backups'/backup_name
        self.check(backup.is_file() and backup.read_bytes() == original_map_bytes, 'Timestamped backup preserves exact previous bytes')
        saved_bytes = (runtime/'relay_moth_maps.json').read_bytes()
        saved = json.loads(saved_bytes)
        self.check(saved['rooms']['quiet_nest']['environment'] == expected_env, 'Saved project contains every authored property and ID')
        self.result['save'] = {'endpoint': '/__editor/save_maps', 'reply': reply, 'backup_sha256': digest(backup), 'previous_map_sha256': hashlib.sha256(original_map_bytes).hexdigest(), 'saved_map_sha256': hashlib.sha256(saved_bytes).hexdigest(), 'exact_backup': True}
        self.assert_no_static_edit_uploads('Project save')
        self.capture('06-saved-project')

        page.locator('#editorClose').click()
        self.check(not page.locator('#wysiwygEditor').is_visible(), 'Close restores the normal gameplay view')
        self.capture('07-gameplay-preview')
        page.reload(wait_until='load', timeout=90000)
        page.wait_for_function("document.body.dataset.ready==='1'", polling=100, timeout=90000)
        if page.locator('#storyModal').is_visible():
            page.keyboard.press('Enter')
        reopened = self.snapshot()
        self.check(reopened['room'] == 'quiet_nest', 'Reopen remains in the authored room')
        self.check(reopened['environment'] == expected_env, 'Reload fetches exact authored map data from disk')
        live = reopened['life']
        self.check(len(live['nodes']) == 2 and all(n['kind'] == 'pump' and n['sprite'] == 'forest_pump_house' and n['active'] and n['scale'] == .9 for n in live['nodes']), 'Reopened live machines use saved kind, appearance, scale and restored state')
        self.check(len(live['residents']) == 2 and all(r['profile'] == 'mechanic' and r['variant'] == self.result['authored']['robot_variant'] for r in live['residents']), 'Reopened residents use saved routine and appearance')
        mapping = {r['id']: r['workNode'] for r in live['residents']}
        self.check(all(mapping[r['id']] == r['work_node'] for r in expected_env['residents']), 'Reopened resident assignments preserve copied references')
        self.check(len(live['moths']) == 10 and all(m['variety'] == 'ripple' for m in live['moths']), 'Reopened habitats produce exact saved counts and variety')
        self.check(reopened['completed'] == [], 'Reopen preserves untouched story authority')
        self.check(not reopened['life']['diagnostics'] and reopened['errors'] == 0, 'Reopened simulation has no contract or runtime faults')
        self.result['reopen'] = reopened
        self.capture('08-reopened-gameplay')
        page.keyboard.press('F2')
        self.select('resident', expected_env['residents'][0]['id'])
        self.check(page.locator('[data-editor-property="profile"]').input_value() == 'mechanic', 'Reopened F2 inspector reads saved routine')
        self.check(page.locator('[data-editor-property="work_node"]').input_value() == expected_env['residents'][0]['work_node'], 'Reopened F2 inspector reads saved relationship')
        self.capture('09-reopened-inspector')

    def export(self):
        page = self.page
        page.locator('#editorClose').click()
        downloads = []
        page.on('download', lambda d: downloads.append(d))
        before = self.snapshot()
        page.keyboard.press('F8')
        deadline = time.monotonic()+90
        while len(downloads) < 2 and time.monotonic() < deadline:
            page.wait_for_timeout(100)
        self.check(len(downloads) == 2, 'Actual F8 produces PNG and JSON browser downloads', [d.suggested_filename for d in downloads])
        files = {}
        for download in downloads:
            name = Path(download.suggested_filename).name
            destination = self.out/name
            download.save_as(destination)
            self.check(download.failure() is None, 'Browser download completes: '+name)
            files[destination.suffix] = destination
        self.check(set(files) == {'.png', '.json'}, 'F8 download pair has expected types')
        from PIL import Image
        with Image.open(files['.png']) as image:
            dimensions = list(image.size)
            self.check(dimensions == [640, 360], 'Downloaded raster has original logical dimensions', dimensions)
            self.check(image.convert('RGB').getextrema() != ((0, 0), (0, 0), (0, 0)), 'Downloaded raster contains rendered image data')
        sidecar = json.loads(files['.json'].read_text())
        self.check(sidecar.get('room') == 'quiet_nest', 'Raster sidecar names authored room')
        self.check('persistent_forest_machinery' in sidecar.get('exported_layers', []), 'Sidecar includes persistent machinery export')
        self.check('ambient_actors' in sidecar.get('live_layer', []), 'Sidecar keeps ambient actors in the live layer')
        after = self.snapshot()
        self.check(after['environment'] == before['environment'], 'Raster export does not modify authored content')
        self.check(after['staticUploads'] == before['staticUploads'] and after['staticBytes'] == before['staticBytes'], 'Raster export does not upload runtime static textures')
        self.check(after['errors'] == 0, 'F8 leaves runtime fault-free')
        self.result['raster'] = {'files': {p.name: digest(p) for p in files.values()}, 'dimensions': dimensions, 'sidecar': sidecar}
        self.capture('10-export-complete')


def run(page, runtime, out, result):
    """Run on a fresh production page; caller owns browser/server lifetime."""
    audit = EditorRun(page, out, result)
    original_map_bytes = (runtime/'relay_moth_maps.json').read_bytes()
    try:
        env = audit.author()
        audit.save_and_reopen(runtime, original_map_bytes, env)
        audit.export()
        return audit
    finally:
        result['checks'] = audit.checks
        result['screenshots'] = list(audit.capture_bytes)
        for name, data in audit.capture_bytes.items():
            (out/name).write_bytes(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--chromium', default='/tmp/chromium')
    parser.add_argument('--angle', choices=['swiftshader', 'gl-egl'], default='swiftshader')
    args = parser.parse_args()
    root, out = args.root.resolve(), args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    original_owner_hash = digest(root/'relay_moth_maps.json')
    result = {'schema': 'relay-moth-browser-editor/v1', 'method': __doc__, 'started_unix': time.time(), 'angle': args.angle, 'source_sha256': source_identity(root)}
    try:
        result['source_commit'] = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
        result['source_dirty'] = bool(subprocess.check_output(['git', 'status', '--porcelain'], cwd=root))
    except (OSError, subprocess.CalledProcessError):
        result['source_commit'] = None
    errors = []
    from playwright.sync_api import sync_playwright
    try:
        with tempfile.TemporaryDirectory(prefix='editor-runtime-', dir=out.parent) as temporary:
            runtime = Path(temporary)
            server = server_snapshot(root, runtime)
            try:
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(executable_path=args.chromium, headless=True, args=['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle='+args.angle, '--enable-unsafe-swiftshader'])
                    page = browser.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=1, accept_downloads=True)
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    page.add_init_script('window.__nativeRAF=window.requestAnimationFrame;window.requestAnimationFrame=()=>1;')
                    try:
                        print('BOOT real isolated localhost editor', flush=True)
                        page.goto(f'http://127.0.0.1:{server.server_address[1]}/index.html', wait_until='load', timeout=90000)
                        page.wait_for_function("document.body.dataset.ready==='1'", polling=100, timeout=90000)
                        result['browser'] = browser.version
                        result['renderer'] = page.evaluate("""()=>{const gl=game.renderer.gl,e=gl.getExtension('WEBGL_debug_renderer_info');return {version:gl.getParameter(gl.VERSION),renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}}""")
                        run(page, runtime, out, result)
                        assert not errors, errors
                        result['passed'] = True
                    except BaseException as error:
                        result['passed'] = False
                        result['failure'] = repr(error)
                        try:
                            result['failure_state'] = page.evaluate(SNAPSHOT)
                            (out/'failure.png').write_bytes(page.screenshot())
                        except Exception:
                            pass
                        raise
                    finally:
                        browser.close()
            finally:
                server.shutdown()
                server.server_close()
    finally:
        result['errors'] = errors
        result['duration_seconds'] = time.time()-result['started_unix']
        result['owner_map_unchanged'] = digest(root/'relay_moth_maps.json') == original_owner_hash
        if not result['owner_map_unchanged']:
            result['passed'] = False
            result.setdefault('failure', 'Owner map file changed outside the isolated snapshot')
        (out/'browser-editor.json').write_text(json.dumps(result, indent=2)+'\n')
    assert result['owner_map_unchanged'], 'Owner map file changed outside isolated snapshot'
    print('LIVING FOREST EDITOR BROWSER PASS', len(result.get('checks', [])), 'checks', flush=True)


if __name__ == '__main__':
    main()
