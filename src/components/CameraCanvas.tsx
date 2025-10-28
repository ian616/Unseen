// src/pages/main.tsx
import { useEffect, useRef, useState } from "react";
import { Application, Assets, AnimatedSprite, Texture } from "pixi.js";
import VideoCanvas from "./VideoCanvas";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./CameraCanvas.module.scss";

export default function CameraCanvas() {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const mountRef = useRef<HTMLDivElement>(null);
    const appRef = useRef<Application | null>(null);
    const animRef = useRef<AnimatedSprite | null>(null);
    const [played, setPlayed] = useState(false);
    const [hover, setHover] = useState(false);

    const startedRef = useRef(false); // 중복실행 방지

    gsap.registerPlugin(ScrollTrigger); 

    // hover animation
    useEffect(() => {
        const el = wrapperRef.current;
        if (!el) return;

        gsap.to(el, {
            scale: hover ? 1.03 : 1,
            duration: 0.15,
            ease: "power2.out",
            transformOrigin: "50% 50%",
            overwrite: "auto",
        });
    }, [hover]);

    const initPixi = async () => {
        if (!mountRef.current || appRef.current) return;

        const app = new Application();
        appRef.current = app;
        await app.init({
            backgroundAlpha: 0,
            resizeTo: mountRef.current,
            autoDensity: true,
            resolution: Math.max(1, window.devicePixelRatio),
            antialias: true,
        });

        mountRef.current.appendChild(app.canvas);

        const paths = Array.from(
            { length: 24 },
            (_, i) => `/assets/sprites/${String(i + 1)}.png`
        );
        const loaded = await Assets.load(paths).catch(
            (e) => (console.error(e), null)
        );
        if (!loaded) return;

        const textures: Texture[] = paths.map((p) => loaded[p]).filter(Boolean);
        const anim = new AnimatedSprite(textures);
        animRef.current = anim;

        anim.anchor.set(0.5);
        anim.roundPixels = true;
        anim.loop = false;
        anim.gotoAndStop(0);

        app.stage.addChild(anim);

        const fit = () => {
            const maxW = Math.max(...textures.map((t) => t.orig.width));
            const maxH = Math.max(...textures.map((t) => t.orig.height));
            const s = Math.min(
                app.screen.width / maxW,
                app.screen.height / maxH
            );
            anim.scale.set(s);
            anim.x = app.screen.width / 2;
            anim.y = app.screen.height / 2;
        };
        fit();

        const onResize = () => fit();
        window.addEventListener("resize", onResize);
    };

    const playAnimation = () => {
        if (startedRef.current) return;
        const anim = animRef.current;
        const el = wrapperRef.current;
        if (!anim || !el) return;
        startedRef.current = true;

        const rect = el.getBoundingClientRect();
        const dx = window.innerWidth / 2 - (rect.left + rect.width / 2);
        const dy = 0;

        const total = anim.totalFrames - 1;
        const proxy = { frame: 0 };

        const tl = gsap.timeline({
            onComplete: () => {
                requestAnimationFrame(() => {
                    gsap.set(el, { clearProps: "x", rotation: 0 });
                });
                setPlayed(true);
            },
        });

        // 스프라이트 프레임
        tl.to(proxy, {
            frame: total,
            duration: 1.5,
            ease: "linear",
            onUpdate: () => anim.gotoAndStop(Math.floor(proxy.frame)),
        });

        // wrapper 이동을 같은 타이밍에 시작
        tl.to(
            el,
            {
                x: dx,
                y: dy,
                rotation: 0,
                duration: 1.5,
                ease: "power2.inOut",
                force3D: true,
            },
            "<" // 동시에 시작
        );
    };

    // camera 애니메이션
    useEffect(() => {
        initPixi();
        if (wrapperRef.current) {
            gsap.set(wrapperRef.current, { rotation: 20 });
        }
        return () => {
            if (appRef.current) {
                appRef.current.destroy(true);
                appRef.current = null;
            }
            animRef.current = null;
        };
    }, []);

    // fade-in 애니메이션
    useEffect(() => {
        if (!wrapperRef.current) return;
        const el = wrapperRef.current;

        gsap.set(el, { x: 300, opacity: 0 });

        const tween = gsap.to(el, {
            x: 0,
            opacity: 1,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: {
                trigger: el,
                start: "top 50%", 
                toggleActions: "play none none reverse",
            },
            toggleActions: 1,
        });

        return () => {
            tween.kill();
        };
    }, []);

    return (
        <div className={`${styles.container} ${played ? styles.centered : ""}`}>
            <div className={styles.movable} ref={wrapperRef}>
                <div className={styles.camera_canvas} ref={mountRef} />
                {played ? <VideoCanvas /> : ""}
                {!played ? (
                    <svg
                        className={styles.hotspot}
                        viewBox="0 0 608 608"
                        preserveAspectRatio="none"
                    >
                        <path
                            d="M134 184 H474 V424 H134 Z"
                            fill="transparent"
                            pointerEvents="visibleFill"
                            onMouseEnter={() => setHover(true)}
                            onMouseLeave={() => setHover(false)}
                            onClick={() => playAnimation()}
                        />
                    </svg>
                ) : (
                    ""
                )}
            </div>
        </div>
    );
}
