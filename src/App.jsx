import { useState } from "react";
import Background from "./components/Background";
import CommandPalette from "./components/CommandPalette";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import ResumePage from "./components/ResumePage";
import ResumePrint from "./components/ResumePrint";
import { usePath } from "./router";

export default function App() {
  const path = usePath();
  const [paletteOpen, setPaletteOpen] = useState(false);

  if (path === "/resume/print") return <ResumePrint />;

  return (
    <>
      <Background />
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Navbar onOpenPalette={() => setPaletteOpen(true)} />
      <ResumePage />
      <Footer onOpenPalette={() => setPaletteOpen(true)} />
      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} />
    </>
  );
}
