import CameraCanvas from "../components/CameraCanvas"
import TitleComponent from "../components/TitleComponent";
import styles from "./Main.module.scss";

export default function Main() {
    return (
        <div className={styles.main}>
            <TitleComponent/>
            <CameraCanvas/>
        </div>
    );
}
