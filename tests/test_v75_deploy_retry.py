"""배포 올리기 단계(deploy-pages)가 GitHub 쪽 간헐 오류로 실패해도 같은 실행 안에서 한 번 더 시도.
둘 다 실패하면 실행은 실패로 남고(숨기지 않음), 알림 단계는 둘 중 하나가 성공했을 때만. (YAML 도구 없이 글자 구조로 확인)"""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
WF = (R / ".github/workflows/build.yml").read_text(encoding="utf8")
PUB = WF[WF.index("\n  publish:"):]

def _step(marker):
    i = PUB.index(marker)
    j = PUB.find("\n      - ", i + 5)
    return PUB[i:j if j > 0 else len(PUB)]

FIRST = _step("      - id: deploy\n")
RETRY = _step("      - name: 배포 다시 시도 (")

def test_first_attempt_may_fail_but_second_does_not_hide_a_double_failure():
    assert "uses: actions/deploy-pages@v4" in FIRST and "continue-on-error: true" in FIRST
    assert "uses: actions/deploy-pages@v4" in RETRY and "id: deploy_retry" in RETRY
    assert "steps.deploy.outcome == 'failure'" in RETRY
    assert "continue-on-error" not in RETRY                      # 두 번 다 실패하면 실행이 실패로 남음

def test_retry_comes_after_first_attempt_with_only_a_wait_step_between():
    a, w, b = PUB.index("      - id: deploy\n"), PUB.index("      - name: 배포 다시 시도 전"), PUB.index("      - name: 배포 다시 시도 (")
    assert a < w < b
    assert PUB[a:w].count("\n      - ") == 0 and PUB[w:b].count("\n      - ") == 0   # 사이에 다른 단계 없음: 첫 시도 → 기다리기 → 재시도

def test_wait_runs_only_after_a_failed_first_attempt_and_is_long_enough():
    wait = _step("      - name: 배포 다시 시도 전")
    assert "id: deploy_wait" in wait and "steps.deploy.outcome == 'failure'" in wait
    n = int(re.search(r"run: sleep (\d+)", wait).group(1))
    assert 45 <= n <= 180                                       # 실측으로 1.4초는 모자람. 너무 길면 실행 시간만 늘어남
    assert "continue-on-error" not in wait

def test_environment_url_and_push_notice_use_either_attempt():
    assert "url: ${{ steps.deploy_retry.outputs.page_url || steps.deploy.outputs.page_url }}" in PUB
    notice = _step("      - name: 관심 단지 새 소식 알림")
    assert "steps.deploy.outcome == 'success' || steps.deploy_retry.outcome == 'success'" in notice

def test_only_one_deploy_pages_pair_exists():
    assert WF.count("actions/deploy-pages@v4") == 2
