import styles from "./TitleComponent.module.scss";

export default function TitleComponent() {
    return (
        <div className={styles.container}>
            <div className={styles.title}>
                <img src="/assets/title.png" />
            </div>

            <p className={styles.description}>
                &nbsp; &nbsp; Back then, the internet was quieter. <br />
                It was a place where people shared their lives, not full of ads.  <br />
                We focused on our families,
                friends, and neighbors, not people behind a screen. <br />
                But there’s no way back to those days. <br />
                <br />
                &nbsp; &nbsp;Countless old and nostalgic videos still lie buried deep within
                YouTube. <br />
                Unseen by the algorithm, untouched for years. <br />
                Let’s see them through the lens once again.
            </p>
        </div>
    );
}
