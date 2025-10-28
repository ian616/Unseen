import CameraCanvas from "../components/CameraCanvas";
import TitleComponent from "../components/TitleComponent";
import CatSticker from "../components/Stickers/CatSticker";
import HeadphoneSticker from "../components/Stickers/HeadphoneSticker";
import styles from "./Main.module.scss";

export default function Main() {
    return (
        <div className={styles.main}>
            <TitleComponent />
            <div className={styles.body}>
                <CameraCanvas />
                <CatSticker />
                <HeadphoneSticker />
            </div>
        </div>
    );
}
