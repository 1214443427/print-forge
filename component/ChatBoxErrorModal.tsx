function ChatBoxErrorModal({
  error,
  prompt,
  onClick,
  onCancel,
}: {
  error: string;
  prompt: string;
  onClick: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="absolute inset-0 bg-black/50 z-50 flex items-center justify-center">
      <div
        className="absolute bg-white border border-red-400 text-center px-4 py-3 gap-2 rounded-xl w-2/3 mt-4 left-1/2 -translate-x-1/2  top-1/2 -translate-y-1/2"
        role="alert"
      >
        <h1 className="text-lg font-bold mb-2  text-red-700">Error</h1>
        <p className="text-sm">{error}</p>
        <p className="mb-4 text-sm">{prompt}</p>
        <div className="flex justify-evenly gap-5 px-5">
          <button
            onClick={onClick}
            className="border py-1 px-2 rounded-xl font-bold bg-green-100 flex-1 cursor-pointer active:scale-95 active:translate-y-0.5"
          >
            Resend
          </button>
          <button
            onClick={onCancel}
            className="border py-1 px-2 rounded-xl font-bold bg-yellow-100 flex-1 cursor-pointer active:scale-95 active:translate-y-0.5"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default ChatBoxErrorModal;
