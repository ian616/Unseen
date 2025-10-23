import Main from "./pages/Main";
import "./App.scss";
import { useEffect } from "react";

function App() {
    useEffect(() => {
        window.scrollTo(0, 0);
        if ("scrollRestoration" in history) {
            history.scrollRestoration = "manual";
        }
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
