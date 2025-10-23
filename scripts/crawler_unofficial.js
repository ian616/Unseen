import fs from "fs";
import path from "path";
import yts from "youtube-search-api"; // https://github.com/damonwonghv/youtube-search-api
import dotenv from "dotenv";
import { google } from "googleapis"; // 메타 조회(공식)
dotenv.config();

const RESULTS_PATH = path.resolve("results_canon.json");

// ── 수집 조건 ──────────────────────────────────────────────────────────────
const PUBLISHED_AFTER = "2008-01-01T00:00:00Z";
const PUBLISHED_BEFORE = "2013-12-31T23:59:59Z";
const MAX_SECONDS = 60;
const MAX_VIEWS = 100;
const searchKeywordList = [
    "lamb"
]; // 검색 키워드 리스트
const searchQuery =
    "before:2012 -music -official -lyrics -mv -cover -trailer -minecraft -fortnite -game -kill -kpop -1080p -remastered"; // 검색 키워드

// ── 페이징/수집 파라미터 ─────────────────────────────────────────────────
const PAGE_SIZE = 20; // youtube-search-api 페이지 크기
const PAGE_COUNT = 20; // 몇 페이지만 훑을지

// ── Google API 클라이언트 ────────────────────────────────────────────────
const API_KEY = process.env.YOUTUBE_API_KEY;
if (!API_KEY) throw new Error("YOUTUBE_API_KEY 가 .env 에 없습니다.");

const youtube = google.youtube({
    version: "v3",
    auth: API_KEY,
});

// ------- 결과 --------
let results = [];
let existingResults = [];

// -------- 유틸 --------
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function loadExisting(fp = RESULTS_PATH) {
    if (!fs.existsSync(fp)) return { rows: [], seen: new Set() };
    const arr = JSON.parse(fs.readFileSync(fp, "utf-8"));
    return { rows: arr };
}

function pushNewItem(newItems) {
    for (const video of newItems) {
        if (!existingResults.some((v) => v.videoId === video.id)) {
            results.push(video);
        }
    }
}

function saveAll(fp, arr) {
    fs.writeFileSync(fp, JSON.stringify(arr, null, 2), "utf-8");
}

function isoToSeconds(iso = "PT0S") {
    const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
    if (!m) return 0;
    const h = +(m[1] || 0),
        mm = +(m[2] || 0),
        s = +(m[3] || 0);
    return h * 3600 + mm * 60 + s;
}

async function fetchVideoMetaBatch(ids) {
    if (!ids.length) return [];
    try {
        const { data } = await youtube.videos.list({
            part: ["contentDetails", "statistics", "snippet"],
            id: ids.join(","),
        });

        return (data.items || []).map((v) => ({
            videoId: v.id,
            url: `https://youtu.be/${v.id}`,
            title: v?.snippet?.title || "",
            channelTitle: v?.snippet?.channelTitle || "",
            publishedAt: v?.snippet?.publishedAt || "",
            durationSeconds: isoToSeconds(
                v?.contentDetails?.duration || "PT0S"
            ),
            viewCount: Number(v?.statistics?.viewCount || 0),
        }));
    } catch (e) {
        console.error(e);
        if (e?.code === 403) console.log(e.message);
        return [];
    }
}

async function filterByRule(items) {
    const candidateIds = [...new Set(items.map((it) => it.id))].filter(Boolean);
    const googleAPISearched = [];
    for (let i = 0; i < candidateIds.length; i += 50) {
        const chunk = candidateIds.slice(i, i + 50);
        const part = await fetchVideoMetaBatch(chunk);
        googleAPISearched.push(...part);
    }

    const filtered = googleAPISearched.filter((it) => {
        if (it.durationSeconds > MAX_SECONDS) return false;
        if (it.viewCount > MAX_VIEWS) return false;
        if (it.publishedAt < PUBLISHED_AFTER) return false;
        if (it.publishedAt > PUBLISHED_BEFORE) return false;
        return true;
    });
    return filtered;
}

// ── 메인 ──────────────────
async function fetchNextPage(count, nextPage) {
    await sleep(100 + Math.random() * 200); // 0.1~0.3초 쉬기(너무 빠르면 429 에러)
    if (!nextPage) return;
    if (count > PAGE_COUNT) {
        console.log("[!] Reached max page count");
        return;
    }

    const res = await yts.NextPage(nextPage, false, PAGE_SIZE);
    if (!res?.items?.length) return;
    console.log("Page", count);
    pushNewItem(res.items);
    console.log("  Total items:", res.items.length);
    await fetchNextPage(count + 1, res.nextPage);
}

async function run() {
    const { rows: existing } = loadExisting();
    existingResults = [...existing];

    for (const key of searchKeywordList) {
        console.log(`\nSearching with keyword: "${key}"`);
        const finalSearchKeyword = `${key} ${searchQuery}`;
        const res1 = await yts.GetListByKeyword(
            finalSearchKeyword,
            false,
            PAGE_SIZE,
            [{ type: "video" }]
        );
        console.log("Page", 1);
        pushNewItem(res1.items);
        console.log("  Total items:", res1.items.length);
        await fetchNextPage(2, res1.nextPage);
    }

    const filtered = await filterByRule(results);
    saveAll(RESULTS_PATH, existingResults.concat(filtered));
    console.log("Saved", filtered.length, "items.");
}

run().catch((e) => console.error(e));
