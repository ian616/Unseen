import { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import styles from "./HeadphoneSticker.module.scss";

export default function HeadphoneSticker() {
  const elRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el) return;

    gsap.set(el, {
      opacity: 0,
    });

    gsap.to(el, {
      opacity: 1,
      duration: 1,
      delay: 0.5,
      ease: "power3.out",
    });
  }, []);

  return (
    <div className={styles.container} ref={elRef}>
      <img src="/assets/headphone_sticker.png" />
    </div>
  );
}