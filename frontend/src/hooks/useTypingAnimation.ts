import { useState, useEffect } from "react";

export function useTypingAnimation(
  strings: string[],
  charDelay = 100,
  pauseAfter = 2000,
): { text: string; isTyping: boolean } {
  const [text, setText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (strings.length === 0) {
      setText("");
      setIsTyping(false);
      return;
    }

    const current = strings[index % strings.length];
    let charIndex = 0;
    setIsTyping(true);

    let timeout = 0;
    const interval = setInterval(() => {
      if (charIndex <= current.length) {
        setText(current.slice(0, charIndex));
        charIndex++;
      } else {
        clearInterval(interval);
        setIsTyping(false);
        // Each command once; the last one stays on screen.
        if (index >= strings.length - 1) return;
        timeout = window.setTimeout(() => {
          setText("");
          setIndex((prev) => prev + 1);
        }, pauseAfter);
      }
    }, charDelay);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
      setIsTyping(false);
    };
  }, [index, strings, charDelay, pauseAfter]);

  return { text, isTyping };
}
