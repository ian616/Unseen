import { useEffect, useRef, useState } from "react";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { useVideoStore } from "../stores/videoStore";
import styles from "./VideoCanvas.module.scss";

declare global {
    interface Window {
        YT: any;
        onYouTubeIframeAPIReady: () => void;
    }
}

export default function VideoCanvas() {
    const playerHostRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<any>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const video = useVideoStore((s) => s.video);
    const next = useVideoStore((s) => s.next);

    const [isReady, setIsReady] = useState(false);

    // canvas effect
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d")!;
        let frameId: number;

        const drawGrain = () => {
            const { width, height } = canvas;
            ctx.clearRect(0, 0, width, height);

            const grainIntensity = 0.15;
            const area = width * height;
            const numPixels = Math.floor(area * grainIntensity);

            for (let i = 0; i < numPixels; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const alpha = Math.random() * 0.3;
                ctx.fillStyle = `rgba(255,255,255,${alpha})`;
                ctx.fillRect(x, y, 1, 1);
            }

            frameId = requestAnimationFrame(drawGrain);
        };

        drawGrain();

        return () => cancelAnimationFrame(frameId);
    }, []);

    useEffect(() => {
        let cancelled = false;

        const ensureScript = () =>
            new Promise<void>((resolve) => {
                if (window.YT && window.YT.Player) return resolve();
                const tag = document.createElement("script");
                tag.src = "https://www.youtube.com/iframe_api";
                document.body.appendChild(tag);
                window.onYouTubeIframeAPIReady = () => resolve();
            });

        (async () => {
            await ensureScript();
            if (cancelled || !playerHostRef.current) return;

            await next();

            await new Promise((r) => requestAnimationFrame(() => r(null)));

            const initialVideo = useVideoStore.getState().video;
            console.log(initialVideo?.videoId);

            playerRef.current = new window.YT.Player(playerHostRef.current, {
                height: "100%",
                width: "100%",
                videoId: initialVideo?.videoId,
                playerVars: {
                    autoplay: 1,
                    controls: 0,
                    playsinline: 1,
                    modestbranding: 1,
                    rel: 0,
                    iv_load_policy: 3,
                    fs: 0,
                    disablekb: 1,
                },
                events: {
                    onReady: (e: any) => {
                        e.target.mute();
                        e.target.playVideo();
                    },
                    onStateChange: (e: any) => {
                        e.target.unMute();
                        const YTState = window.YT?.PlayerState;
                        if (!YTState) return;

                        if (e.data === YTState.PLAYING) {
                            setIsReady(true);
                        }
                        if (e.data === YTState.ENDED) {
                            setIsReady(false);
                            next();
                        }
                    },
                    onError: () => {
                        next();
                    },
                },
            });
        })();

        return () => {
            cancelled = true;
            try {
                playerRef.current?.destroy?.();
            } catch {}
        };
    }, []);

    useEffect(() => {
        if (!playerRef.current || !video?.videoId) return;
        try {
            playerRef.current.mute();
            playerRef.current.loadVideoById(video.videoId);
            playerRef.current?.playVideo();
            console.log(video.videoId);
        } catch (e) {
            console.error(e);
        }
    }, [video]);

    const togglePlay = () => {
        const p = playerRef.current;
        if (!p || !window.YT) return;
        const S = window.YT.PlayerState;
        const state = p.getPlayerState();
        if (state === S.PLAYING) p.pauseVideo();
        else p.playVideo();
    };

    const formatDate = (isoString: string): string => {
        const date = new Date(isoString);
        return date.toLocaleDateString("en-US", {
            month: "2-digit",
            day: "2-digit",
            year: "numeric",
        });
    };
    return (
        <div className={styles.container}>
            <div className={`${styles.leftArrow} ${styles.arrow}`}>
                <FaChevronLeft size={13} />
            </div>
            <div
                className={styles.playerContainer}
                onClick={() => togglePlay()}
            >
                <div
                    className={`${styles.offset} ${
                        isReady ? "" : styles.loading
                    }`}
                >
                    <div ref={playerHostRef} />
                </div>
                <canvas ref={canvasRef} className={styles.effectCanvas} />
                {isReady && (
                    <div className={styles.date}>
                        {formatDate(video?.publishedAt!)}
                    </div>
                )}
            </div>
            <div
                className={`${styles.rightArrow} ${styles.arrow}`}
                onClick={() => {
                    setIsReady(false);
                    next();
                }}
            >
                <FaChevronRight size={13} />
            </div>
        </div>
    );
}
