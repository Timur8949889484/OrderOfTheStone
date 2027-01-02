export interface ChatMessage {
  id: number;
  text: string;
  createdAt: number;
}

type ChatListener = () => void;

const MAX_MESSAGES = 100;

class ChatStore {
  public messages: ChatMessage[] = [];
  private nextId = 1;
  private listeners = new Set<ChatListener>();

  addMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.messages.push({
      id: this.nextId++,
      text: trimmed,
      createdAt: performance.now(),
    });
    if (this.messages.length > MAX_MESSAGES) {
      this.messages.shift();
    }
    this.notify();
  }

  clear() {
    if (this.messages.length === 0) return;
    this.messages = [];
    this.notify();
  }

  subscribe(listener: ChatListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const chatStore = new ChatStore();
