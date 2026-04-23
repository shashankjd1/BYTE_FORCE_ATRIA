import { useState, useRef, useEffect } from "react";

export default function SimpleChat() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant', text: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: 'user', text: userMessage }]);
    setLoading(true);

    try {
      const res = await fetch(`http://127.0.0.1:8000/chat?q=${encodeURIComponent(userMessage)}`);
      const data = await res.json();

      let reply = "No response from AI.";
      if (data && data.choices && data.choices.length > 0) {
        reply = data.choices[0].message.content;
      } else if (data && data.error && data.details) {
        reply = `Error: ${JSON.stringify(data.details)}`;
      }

      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [...prev, { role: 'assistant', text: 'Error connecting to the backend. Please check if FastAPI is running.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] w-full max-w-4xl mx-auto space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">🤖 AI Copilot (Groq Powered)</h2>
        <p className="text-slate-400 text-sm">Ask questions about fairness analysis, bias mitigation, or dataset parameters.</p>
      </div>

      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto bg-slate-900/50 border border-slate-700/50 p-6 rounded-2xl flex flex-col space-y-4 shadow-inner"
      >
        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 space-y-3">
            <span className="text-4xl">👋</span>
            <p>Hello! I am your AI fairness copilot. How can I help you today?</p>
          </div>
        )}
        
        {messages.map((m, i) => (
          <div key={i} className={`flex items-start max-w-[85%] ${m.role === 'user' ? 'ml-auto justify-end' : 'mr-auto justify-start'}`}>
            {m.role === 'assistant' && (
              <div className="w-8 h-8 rounded-full bg-violet-600/20 text-violet-400 flex items-center justify-center mr-3 shrink-0">
                🤖
              </div>
            )}
            <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
              m.role === 'user' 
              ? 'bg-violet-600 text-white rounded-br-none shadow-lg shadow-violet-900/20' 
              : 'bg-slate-800 border border-slate-700 text-slate-200 rounded-bl-none shadow-md'
            }`}>
              {m.text.split('\n').map((line, idx) => (
                 <span key={idx}>{line}<br/></span>
              ))}
            </div>
            {m.role === 'user' && (
              <div className="w-8 h-8 rounded-full bg-slate-700 text-white flex items-center justify-center ml-3 shrink-0">
                👤
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex items-start max-w-[85%] mr-auto justify-start">
             <div className="w-8 h-8 rounded-full bg-violet-600/20 text-violet-400 flex items-center justify-center mr-3 shrink-0">🤖</div>
             <div className="p-4 rounded-2xl bg-slate-800 border border-slate-700 text-slate-400 rounded-bl-none flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-violet-500 animate-pulse"></span>
                <span className="w-2 h-2 rounded-full bg-violet-500 animate-pulse delay-75"></span>
                <span className="w-2 h-2 rounded-full bg-violet-500 animate-pulse delay-150"></span>
             </div>
          </div>
        )}
      </div>

      <div className="flex gap-3 bg-slate-800/80 p-3 rounded-2xl border border-slate-700/50 backdrop-blur-md shrink-0">
        <input
          className="flex-1 p-3 rounded-xl bg-slate-900/50 border border-slate-700/50 text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/50 transition-all font-medium"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Ask a question..."
          disabled={loading}
        />
        <button
          onClick={sendMessage}
          disabled={loading || !input.trim()}
          className="px-6 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold rounded-xl hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-violet-900/40 transition-all flex items-center gap-2"
        >
          {loading ? 'Thinking...' : 'Send 🚀'}
        </button>
      </div>
    </div>
  );
}