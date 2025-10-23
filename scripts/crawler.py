# -*- coding: utf-8 -*-
# 2008–2013 업로드 & 조회수<100 & 길이<180초 동영상만 수집 → results.json 저장

import datetime as _dt
import os, json, time, re
from typing import List, Dict, Optional
from dotenv import load_dotenv
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

# ── 설정 ────────────────────────────────────────────────────────────────────
load_dotenv()
API_KEY = os.getenv("YOUTUBE_API_KEY")
if not API_KEY:
    raise RuntimeError("YOUTUBE_API_KEY가 .env에 없습니다.")

YOUTUBE = build("youtube", "v3", developerKey=API_KEY)

PUBLISHED_AFTER  = "2008-01-01T00:00:00Z"
PUBLISHED_BEFORE = "2013-12-31T00:00:00Z"

# search.list 튜닝
VIDEO_DURATION_FILTER = "short"     # (<= 4:59) 3분 미만은 후처리
ORDER = "date"                      # 업로드 순; 필요시 relevance로 변경
REGIONS = ["US", "GB", "CA", "AU", "KR", "JP"]  # 끝의 None은 전세계
PAGE_SIZE = 50                      # search.list 최대 50
TARGET_MAX = 200                    # 최종 수집 목표 개수(원하면 늘려도 됨)
MAX_SECONDS = 60                     # 길이 필터 (초)
MAX_VIEWCOUNT = 100                # 조회수 필터
SLEEP = 0.15                        # rate-limit 완충

# ── 유틸 ────────────────────────────────────────────────────────────────────
_ISO_RX = re.compile(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?")

def iso8601_duration_to_seconds(iso: str) -> int:
    """
    YouTube contentDetails.duration (ISO8601)를 초로 변환
    ex) PT2M34S -> 154
    """
    m = _ISO_RX.fullmatch(iso)
    if not m: 
        return 0
    h = int(m.group(1) or 0)
    m_ = int(m.group(2) or 0)
    s = int(m.group(3) or 0)
    return h*3600 + m_*60 + s

def batched(iterable, n):
    buf = []
    for x in iterable:
        buf.append(x)
        if len(buf) == n:
            yield buf
            buf = []
    if buf:
        yield buf

# ── 핵심 로직 ───────────────────────────────────────────────────────────────
def month_windows_rfc3339(start_iso: str, end_iso: str):
    """RFC3339(YYYY-MM-DDTHH:MM:SSZ) 범위를 월 단위 [start, next_month)로 쪼갬."""
    def _to_date(s: str) -> _dt.date:
        return _dt.datetime.fromisoformat(s.replace("Z", "+00:00")).date()
    s = _to_date(PUBLISHED_AFTER)
    e = _to_date(PUBLISHED_BEFORE)  # exclusive로 다루려면 +1일 처리
    cur = _dt.date(s.year, s.month, 1)
    last = _dt.date(e.year, e.month, 1)
    while cur <= last:
        # 다음달 1일
        nxt = (cur.replace(day=28) + _dt.timedelta(days=4)).replace(day=1)
        # 구간: [cur, min(nxt, e+1day))
        start = cur.isoformat() + "T00:00:00Z"
        end_ex = min(nxt, e + _dt.timedelta(days=1)).isoformat() + "T00:00:00Z"
        yield start, end_ex
        cur = nxt

def search_candidate_video_ids_monthly(region: Optional[str]):
    """
    월별로 publishedAfter/Before를 바꿔가며 후보 videoId를 yield.
    기존 search_candidate_video_ids(region)와 달리 '통 범위'가 아니라 '월 슬라이스'로 훑음.
    """
    for after_iso, before_iso in month_windows_rfc3339(PUBLISHED_AFTER, PUBLISHED_BEFORE):
        page_token = None
        while True:
            params = {
                "part": "id",
                "type": "video",
                "order": ORDER,
                "publishedAfter": after_iso,
                "publishedBefore": before_iso,
                "videoDuration": VIDEO_DURATION_FILTER,
                "maxResults": PAGE_SIZE,
            }
            if region:
                params["regionCode"] = region
            if page_token:
                params["pageToken"] = page_token

            try:
                resp = YOUTUBE.search().list(**params).execute()  # search.list: 페이지네이션 + nextPageToken
            except HttpError as e:
                if getattr(e, "resp", None) is not None and e.resp.status == 403:
                    print("exceed")  # quotaExceeded / dailyLimitExceeded
                    break
                break

            items = resp.get("items", []) or []
            for it in items:
                vid = it.get("id", {}).get("videoId")
                if vid:
                    yield vid

            page_token = resp.get("nextPageToken")
            if not page_token:
                break
            time.sleep(SLEEP)

def search_candidate_video_ids(region: Optional[str]):
    """
    검색어 없이 기간/길이만으로 후보 videoId를 계속 yield
    (q 파라미터는 선택이며, 기간/유형/길이만으로도 검색 가능)
    """
    page_token = None
    while True:
        params = {
            "part": "id",
            "type": "video",
            "order": ORDER,
            "publishedAfter": PUBLISHED_AFTER,
            "publishedBefore": PUBLISHED_BEFORE,
            "videoDuration": VIDEO_DURATION_FILTER,
            "maxResults": PAGE_SIZE,
        }
        if region:
            params["regionCode"] = region
        if page_token:
            params["pageToken"] = page_token

        try:
            resp = YOUTUBE.search().list(**params).execute()  # 100 유닛
        except HttpError as e:
            # 403(쿼터 초과 등)일 땐 사용자 알림만 출력하고 조용히 종료
            if getattr(e, "resp", None) is not None and e.resp.status == 403:
                print("exceed")  # quotaExceeded / dailyLimitExceeded
                return
            return

        ids = [it["id"]["videoId"] for it in resp.get("items", []) if it.get("id", {}).get("videoId")]
        for vid in ids:
            yield vid

        page_token = resp.get("nextPageToken")
        if not page_token:
            return
        time.sleep(SLEEP)

def fetch_video_meta(video_ids: List[str]) -> List[Dict]:
    """
    videos.list로 통계/길이/스니펫 받아오기 (최대 50개/회, 1 유닛)
    """
    if not video_ids:
        return []
    try:
        r = YOUTUBE.videos().list(
            part="contentDetails,statistics,snippet",
            id=",".join(video_ids)
        ).execute()
    except HttpError:
        return []
    rows = []
    for v in r.get("items", []):
        dur_iso = v.get("contentDetails", {}).get("duration", "PT0S")
        secs = iso8601_duration_to_seconds(dur_iso)
        stats = v.get("statistics", {})
        view_count = int(stats.get("viewCount", "0")) if "viewCount" in stats else 0
        rows.append({
            "videoId": v.get("id"),
            "url": f"https://youtu.be/{v.get('id')}",
            "title": v.get("snippet", {}).get("title", ""),
            "channelTitle": v.get("snippet", {}).get("channelTitle", ""),
            "publishedAt": v.get("snippet", {}).get("publishedAt", ""),
            "durationSeconds": secs,
            "viewCount": view_count,
        })
    return rows

def run():
    results: List[Dict] = []
    seen = set()

    print(f"[*] Window: {PUBLISHED_AFTER} ~ {PUBLISHED_BEFORE} | rule: views<{MAX_VIEWCOUNT} & duration<{MAX_SECONDS}s")
    # 후보 수집
    bucket = []
    for vid in search_candidate_video_ids_monthly(region=None):
        if vid in seen:
            continue
        seen.add(vid)
        bucket.append(vid)

        # 50개씩 메타 조회 → 필터
        if len(bucket) == 50:
            metas = fetch_video_meta(bucket)
            for row in metas:
                if row["viewCount"] < MAX_VIEWCOUNT and row["durationSeconds"] < MAX_SECONDS:
                    results.append(row)
                    print(f"[+] {len(results):03d}  {row['publishedAt']} | {row['viewCount']} views | {row['durationSeconds']}s | {row['title']}")
                    if len(results) >= TARGET_MAX:
                        return results
            bucket = []
            time.sleep(SLEEP)

    # 남은 잔여
    if bucket:
        metas = fetch_video_meta(bucket)
        for row in metas:
            if row["viewCount"] < MAX_VIEWCOUNT and row["durationSeconds"] < MAX_SECONDS:
                results.append(row)
                print(f"[+] {len(results):03d}  {row['publishedAt']} | {row['viewCount']} views | {row['durationSeconds']}s | {row['title']}")
                if len(results) >= TARGET_MAX:
                    return results
        time.sleep(SLEEP)


    return results

# ── json 로딩&저장 ────────────────────────────────────────────────────────────────────
def load_existing(path):
    if not os.path.exists(path):
        return [], set()
    with open(path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    ids = {item["videoId"] for item in data}
    return data, ids

def save_all(path, full_list):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(full_list, f, ensure_ascii=False, indent=2)

def run_with_continuation():
    path = "results_python.json"
    existing, seen_ids = load_existing(path)

    # run()는 새 결과 리스트를 반환하는 함수라고 가정
    new = run()  # your scraping logic
    for item in new:
        if item["videoId"] not in seen_ids:
            existing.append(item)
            seen_ids.add(item["videoId"])
            print(f"Added new videoId: {item['videoId']}")

    save_all(path, existing)
    print(f"완료. 전체 저장된 영상 수: {len(existing)}")

if __name__ == "__main__":
    run_with_continuation()