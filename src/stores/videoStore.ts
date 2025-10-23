import { create } from "zustand";

export interface Video {
  videoId: string;
  url: string;
  title: string;
  channelTitle: string;
  publishedAt: string;
  durationSeconds: number;
  viewCount: number;
}

let cachedVideos: Video[];

async function getVideos(): Promise<Video[]> {
  if (!cachedVideos) {
    const res = await fetch("/assets/video_id.json", { cache: "force-cache" });
    if (!res.ok) throw new Error("Failed to fetch video_id.json");
    cachedVideos = await res.json();
  }
  return cachedVideos;
}

type VideoStore = {
  video: Video | null;
  next: () => Promise<void>;
};

export const useVideoStore = create<VideoStore>((set) => ({
  video: null,

  next: async () => {
    const list = await getVideos();
    if (!list.length) return;
    const pick = list[Math.floor(Math.random() * list.length)];
    set({ video: pick });
  },
}));