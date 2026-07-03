import { useRef, useState, useLayoutEffect, useEffect } from "react";
import { gsap } from "gsap";
import { FaGithub } from "react-icons/fa";
import { MdEmail } from "react-icons/md";
import Twemoji from "react-twemoji";
import styles from "./CatSticker.module.scss";

export default function CatSticker() {
    const bubbleRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [bubbleOn, setBubbleOn] = useState(false);
    const [renderBubble, setRenderBubble] = useState(false);

    const bubbleTlRef = useRef<gsap.core.Timeline | null>(null);

    const handleClick = () => {
        setRenderBubble(true); // DOM 생성
        setBubbleOn(true); // 열기
    };

    useLayoutEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const ctx = gsap.context(() => {
            gsap.fromTo(
                el,
                { opacity: 0, y: 40 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.9,
                    delay: 0.6,
                    ease: "power3.out",
                }
            );
        }, containerRef);
        return () => ctx.revert();
    }, []);

    // 말풍선 타임라인 생성
    useLayoutEffect(() => {
        if (!renderBubble || !bubbleRef.current) return;

        const el = bubbleRef.current;
        bubbleTlRef.current?.kill();

        const tl = gsap.timeline({ paused: true });
        tl.fromTo(
            el,
            { autoAlpha: 0, x: -10, scale: 0.95 },
            { autoAlpha: 1, x: 0, scale: 1, duration: 0.25, ease: "power2.out" }
        );

        tl.eventCallback("onReverseComplete", () => {
            setRenderBubble(false);
            bubbleTlRef.current?.kill();
            bubbleTlRef.current = null;
        });

        bubbleTlRef.current = tl;
        tl.play(0);
    }, [renderBubble]);

    useEffect(() => {
        const tl = bubbleTlRef.current;
        if (!tl) return;
        if (bubbleOn) {
            tl.play();
        } else {
            tl.reverse();
        }
    }, [bubbleOn]);

    // 외부 클릭으로 닫기
    useEffect(() => {
        if (!bubbleOn) return;
        const handleOutsideClick = (e: MouseEvent) => {
            const cat = containerRef.current;
            const bubble = bubbleRef.current;
            if (
                cat &&
                bubble &&
                !cat.contains(e.target as Node) &&
                !bubble.contains(e.target as Node)
            ) {
                setBubbleOn(false); // reverse 트리거
            }
        };
        document.addEventListener("mousedown", handleOutsideClick, true);
        return () =>
            document.removeEventListener("mousedown", handleOutsideClick, true);
    }, [bubbleOn]);

    return (
        <div className={styles.container} ref={containerRef}>
            <div className={styles.cat} onClick={handleClick}>
                <img
                    src="/assets/cat_sticker.png"
                    alt="cat"
                    draggable={false}
                />
            </div>

            {renderBubble && (
                <div className={styles.speechBubble} ref={bubbleRef}>
                    <div className={styles.infoBox}>
                        <a
                            href="https://github.com/ian616"
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.linkRow}
                        >
                            <FaGithub className={styles.icon} />
                            <span className={styles.text}>ian616</span>
                        </a>
                        <a
                            href="mailto:sung1lee@kaist.ac.kr"
                            className={styles.linkRow}
                        >
                            <MdEmail className={styles.icon} />
                            <span className={styles.text}>
                                sung1lee@kaist.ac.kr
                            </span>
                        </a>
                        <div className={styles.name}>
                            <span className={styles.flag}>
                                <Twemoji>🇰🇷</Twemoji>
                            </span>
                            &nbsp; Sungwon Lee, KAIST SoC
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
