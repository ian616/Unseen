import Main from "./pages/Main";
import "./App.scss";
import { useLayoutEffect } from "react";

function App() {
    useLayoutEffect(() => {
        if ("scrollRestoration" in history) {
            history.scrollRestoration = "manual";
        }
        window.scrollTo(0, 0);
    }, []);

    return (
        <>
            <div className="App">
                <Main />
            </div>
        </>
    );
}

export default App;
