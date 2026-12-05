/**
 * Shared browser speech-to-text dictation helper.
 * Eliminates duplicated SpeechRecognition setup across components.
 */
export function isSpeechSupported() {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startVoiceDictation({ lang = 'en-IN', onTranscript, onError, onEnd }) {
  const SpeechRecognition =
    typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  if (!SpeechRecognition) {
    onError?.('Voice dictation is not supported in this browser. Type your note instead.');
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || '';
    if (transcript) onTranscript?.(transcript);
    onEnd?.();
  };
  recognition.onerror = () => {
    onError?.('Could not capture voice audio. Check microphone permission or type instead.');
    onEnd?.();
  };
  recognition.onend = () => onEnd?.();

  recognition.start();
  return recognition;
}
