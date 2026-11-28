import json
from playwright.sync_api import sync_playwright
URL = 'http://localhost:4178/song-maker/'
seen = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg = b.new_page(viewport={'width': 900, 'height': 1000})
    pg.add_init_script("if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('song-maker.settings', JSON.stringify({provider:'gemini', geminiKey:'TESTKEY', geminiModel:'gemini-2.5-flash'}))}")
    H = {'Access-Control-Allow-Origin': '*'}
    def handle(route):
        u = route.request.url; seen.append(u.split('v1beta')[1])
        if '/models?' in u:
            return route.fulfill(status=200, content_type='application/json', headers=H, body=json.dumps({'models': [{'name': 'models/gemini-3.9-flash', 'supportedGenerationMethods': ['generateContent']}]}))
        if 'gemini-3.9-flash:' in u:
            return route.fulfill(status=200, content_type='application/json', headers=H, body=json.dumps({'candidates': [{'content': {'parts': [{'text': '{"ok":true}'}]}}]}))
        return route.fulfill(status=404, content_type='application/json', headers=H, body=json.dumps({'error': {'code': 404, 'message': 'This model models/gemini-3.8-flash is no longer available to new users.'}}))
    pg.route('https://generativelanguage.googleapis.com/**', handle)
    pg.goto(URL)
    pg.get_by_role('button', name=__import__('re').compile('설정')).first.click()
    print('model field:', pg.input_value('[data-testid=gemini-model]'))
    pg.get_by_role('button', name=__import__('re').compile('연결 테스트|테스트')).first.click()
    pg.wait_for_timeout(1500)
    print('toast:', pg.locator('.toast').all_inner_texts())
    print('stored:', json.loads(pg.evaluate("localStorage.getItem('song-maker.settings')"))['geminiModel'])
    print('calls:', seen)
    pg.screenshot(path='/workspace/song-maker-shots/gemini_model_settings.png')
    b.close()
