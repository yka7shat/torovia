import { messageParts } from './messageParts.js';

export function MessageText({ text, onCopy }: { text: string; onCopy: (text: string) => void }) {
  return (
    <div className="chat-message-text">
      {messageParts(text).map((part, index) =>
        part.language !== undefined ? (
          <div className="chat-code" key={index}>
            <header>
              <span>{part.language}</span>
              <button aria-label="Copy code" onClick={() => onCopy(part.text)}>
                Copy code
              </button>
            </header>
            <pre>
              <code>{part.text}</code>
            </pre>
          </div>
        ) : (
          <p key={index}>{part.text}</p>
        ),
      )}
    </div>
  );
}
