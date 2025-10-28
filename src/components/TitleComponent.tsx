import { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import styles from "./TitleComponent.module.scss";

export default function TitleComponent() {
  const descriptionRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = descriptionRef.current;
    if (!el) return;

    // 초기 상태: 살짝 위 + 멀리 + 흐림
    gsap.set(el, {
      opacity: 0.2,
      x: -200,
      y: -200,
      scale: 0.96,
      filter: "blur(4px)",
      transformPerspective: 600,
      rotateX: 30, // 살짝 위로 기울인 듯
    });

    // 등장 애니메이션
    gsap.to(el, {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      filter: "blur(0px)",
      rotateX: 0,
      duration: 1,
      ease: "power3.out",
    });
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.title}>
        <img src="/assets/title.png" />
      </div>
      <div className={styles.description_box} ref={descriptionRef}>
        <p className={styles.description}>
          &nbsp; &nbsp; Back then, YouTube was quiet place. <br />
          There were no algorithms deciding what deserved to be seen, <br />
          no endless feeds, no annoying thumbnails. <br />
          People simply shared fragments of their lives filled with
          their families, friends and lovers. <br />
          <br />
          &nbsp; &nbsp;Countless old videos still lie buried deep within YouTube.
          <br />
          Unseen by the algorithm, untouched for years. <br />
          Let’s see them through the lens once again.
        </p>
      </div>
    </div>
  );
}