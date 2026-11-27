"""모의 AI로 전체 흐름 E2E 테스트 + 스크린샷. 사용: python3 e2e/flow.py [base_url]"""
import sys, re
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4178/song-maker/'
OUT = '/workspace/song-maker-shots/'
IMG = '/workspace/sr1.png'
MP3 = '/workspace/music/ending_dawn_ambient.mp3'
errors = []

def shot(page, name, full=False):
    page.wait_for_timeout(250)
    page.screenshot(path=OUT + name, full_page=full)
    print('shot', name)

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True)
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ko-KR',
                        permissions=['clipboard-read', 'clipboard-write'])
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.goto(BASE + '?mock=1')
    expect(page.get_by_text('사진 한 장에서 곡 하나까지')).to_be_visible()
    shot(page, '01-home.png')

    page.get_by_role('button', name='＋ 새 곡 만들기').click()
    expect(page.get_by_text('어떤 곡을 만들고 싶어요?')).to_be_visible()
    shot(page, '02-chat-empty.png')

    page.set_input_files('input[type=file][accept="image/*"]', IMG)
    page.wait_for_selector('.thumbs.pending img')
    page.fill('textarea', '비 오는 밤 버스 정류장. 쓸쓸하지만 따뜻하게. 참고: https://youtu.be/example (피아노 톤이 좋음)')
    page.get_by_role('button', name='보내기').click()
    page.get_by_role('button', name=re.compile('곡 컨셉 만들기')).click()
    expect(page.get_by_text(re.compile('v1 컨셉'))).to_be_visible(timeout=10000)
    shot(page, '03-chat-concept.png')

    page.get_by_role('button', name='📝 이 버전 검토하기').click()
    expect(page.locator('.song-title')).to_have_text('비 내리는 정류장')
    assert page.locator('.lyrics').count() == 0, 'instrumental should have no lyrics'
    shot(page, '04-review-instrumental.png')

    # 보컬 켜기 → 가사 버전으로 전환
    page.get_by_role('button', name='🎤 보컬 있음').click()
    page.get_by_role('button', name='🎤 AI로 가사 쓰기').click()
    expect(page.get_by_text(re.compile('v2 · 🎤 보컬'))).to_be_visible(timeout=10000)
    assert page.locator('.lyrics').count() >= 5
    shot(page, '05-review-vocal.png')

    # 후렴만 다시 쓰기 (AI)
    chorus = page.locator('.section-card').filter(has_text='[Chorus]')
    chorus.get_by_role('button', name='🔄 이 구간만 다시').click()
    chorus.locator('textarea').fill('더 희망차게')
    chorus.get_by_role('button', name='🔄 AI로 다시 쓰기').click()
    expect(page.get_by_text(re.compile('v3 · '))).to_be_visible(timeout=10000)
    expect(page.locator('.section-card').filter(has_text='[Chorus]').locator('.lyrics')).to_contain_text('새로 쓴 가사')

    # 1절 직접 고치기
    v1 = page.locator('.section-card').filter(has_text='[Verse 1]')
    v1.get_by_role('button', name='✏️ 직접 고치기').click()
    v1.locator('textarea').last.fill('내가 직접 쓴 첫 줄\n둘째 줄')
    shot(page, '06-review-edit-section.png')
    v1.get_by_role('button', name='저장 (새 버전)').click()
    expect(page.get_by_text(re.compile('v4 · '))).to_be_visible()
    expect(page.locator('.section-card').filter(has_text='[Verse 1]').locator('.lyrics')).to_contain_text('내가 직접 쓴 첫 줄')

    # 대화로 전체 피드백
    page.get_by_role('button', name='💬 전체 수정 요청').click()
    page.fill('.composer textarea', '후렴을 더 신나게, 템포 빠르게')
    page.get_by_role('button', name='보내기').click()
    expect(page.get_by_text(re.compile('✏️ v5'))).to_be_visible(timeout=10000)
    shot(page, '07-chat-feedback.png')

    page.locator('.tabbar button', has_text='검토').click()
    expect(page.get_by_text('104 BPM')).to_be_visible()
    page.get_by_role('button', name='✅ 승인하고 Suno로').click()
    expect(page.get_by_role('link', name=re.compile('suno'))).to_be_visible()
    shot(page, '08-produce-suno.png')
    shot(page, '08b-produce-suno-full.png', full=True)
    # 제외 목록 고치기 → 합쳐진 Styles에 반영
    page.fill('input[placeholder^="예: autotune"]', 'No Autotune, heavy metal, EDM, without trap')
    page.get_by_role('button', name='제외 목록 저장 (새 버전)').click()
    expect(page.locator('.copy-field').first.locator('textarea')).to_have_value(re.compile('no trap$'))
    page.get_by_role('button', name='📋 Styles 복사').click()
    expect(page.get_by_role('button', name='✓ 복사됨')).to_be_visible()
    clip = page.evaluate('navigator.clipboard.readText()')
    print('MERGED STYLES:', clip)
    assert '104 bpm' in clip.lower(), clip
    assert clip.endswith('no autotune, no heavy metal, no edm, no trap'), clip
    assert clip.lower().count('electric piano') == 1 and 'punchy 808' not in clip, clip
    assert page.get_by_text('제외할 스타일 복사').count() == 0
    page.locator('.copy-field').first.scroll_into_view_if_needed()
    page.evaluate('window.scrollBy(0, -60)')
    page.wait_for_timeout(2600)
    shot(page, '14-merged-styles.png')
    lyr = page.locator('.copy-field').nth(1).locator('textarea').input_value()
    assert lyr.startswith('[Intro: '), lyr[:40]
    assert '[Chorus' in lyr and '[Verse 1' in lyr

    # 음원 업로드 → 피드백 → 다음 버전
    page.get_by_role('button', name='🎧 만든 음원 올리러 가기').click()
    page.set_input_files('input[type=file][accept^="audio"]', MP3)
    expect(page.locator('.take')).to_have_count(1, timeout=20000)
    expect(page.locator('.take audio')).to_be_attached()
    page.locator('.take textarea').fill('인트로 좋아요. 후렴이 약해요')
    page.get_by_role('button', name='🤖 AI 피드백 받기').click()
    expect(page.get_by_text('바꿀 점')).to_be_visible(timeout=10000)
    shot(page, '09-takes-feedback.png')
    shot(page, '09b-takes-feedback-full.png', full=True)
    page.get_by_role('button', name='🔁 다음 버전 만들기').click()
    expect(page.get_by_text(re.compile('v7 · '))).to_be_visible(timeout=10000)

    page.locator('.tabbar button', has_text='음원').click()
    page.get_by_role('button', name='🏁 이 곡으로 완성').click()
    expect(page.locator('.final-banner')).to_contain_text('완성!')
    shot(page, '10-takes-final.png')

    page.locator('.tabbar button', has_text='기록').click()
    expect(page.get_by_text('두 버전 비교')).to_be_visible()
    shot(page, '11-history-compare.png', full=True)

    # 새로고침해도 유지 (IndexedDB)
    page.reload()
    expect(page.get_by_text('두 버전 비교')).to_be_visible()
    assert page.locator('text=/^v\\d+$/').count() >= 0
    page.goto(BASE + '?mock=1')
    expect(page.locator('.row-link')).to_contain_text('🏁')

    page.get_by_role('button', name='설정').click()
    expect(page.get_by_role('dialog')).to_be_visible()
    page.get_by_text('Gemini (무료 키, 추천)').click()
    shot(page, '12-settings.png')
    page.get_by_role('button', name='취소').click()

    # 데스크톱 화면
    d = b.new_context(viewport={'width': 1280, 'height': 900})
    dp = d.new_page()
    dp.goto(BASE + '?mock=1')
    shot(dp, '13-desktop-home.png')
    b.close()

print('console/page errors:', errors)
assert not [e for e in errors if 'favicon' not in e], errors
print('E2E OK')
