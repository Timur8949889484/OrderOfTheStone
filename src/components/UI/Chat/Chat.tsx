import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { chatStore, type ChatMessage } from "../../../store/chatStore";
import "./Chat.scss";

interface ChatProps {
  isOpen: boolean;
  initialText: string;
  onClose: () => void;
}

const MESSAGE_LIFETIME_MS = 8000;

export function Chat({ isOpen, initialText, onClose }: ChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    ...chatStore.messages,
  ]);
  const [input, setInput] = useState("");
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [now, setNow] = useState(() => performance.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    setInput(isOpen ? initialText : "");
  }

  useEffect(() => {
    const sync = () => {
      setMessages([...chatStore.messages]);
      setNow(performance.now());
    };
    return chatStore.subscribe(sync);
  }, []);

  useEffect(() => {
    if (isOpen || messages.length === 0) return;
    const timer = setInterval(() => {
      setNow(performance.now());
    }, 500);
    return () => clearInterval(timer);
  }, [isOpen, messages.length]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const el = inputRef.current;
    if (el) {
      el.focus();
      requestAnimationFrame(() => {
        const len = el.value.length;
        el.setSelectionRange(len, len);
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, isOpen]);

  const visibleMessages = isOpen
    ? messages
    : messages.filter((m) => now - m.createdAt < MESSAGE_LIFETIME_MS);

  if (!isOpen && visibleMessages.length === 0) {
    return null;
  }

  return (
    <div
      className={`mc-chat ${isOpen ? "is-open" : ""}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {visibleMessages.length > 0 && (
        <div className="mc-chat-messages" ref={listRef}>
          {visibleMessages.map((m) => (
            <div
              key={m.id}
              className={`mc-chat-line ${isOpen ? "" : "is-fading"}`}
            >
              {m.text}
            </div>
          ))}
        </div>
      )}

      {isOpen && (
        <input
          ref={inputRef}
          type="text"
          className="mc-chat-input"
          value={input}
          maxLength={256}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.code === "Escape") {
              e.preventDefault();
              onClose();
            } else if (e.code === "Enter") {
              e.preventDefault();
              if (input.trim()) {
                chatStore.addMessage(input);
              }
              setInput("");
              onClose();
            }
          }}
        />
      )}
    </div>
  );
}
