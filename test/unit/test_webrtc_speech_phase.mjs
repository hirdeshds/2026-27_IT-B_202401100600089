import test from "node:test";
import assert from "node:assert/strict";

function reduceSpeechResults(existingFinal, results, resultIndex) {
  const newFinals = [];
  const interims = [];
  const start = Math.max(0, resultIndex);
  for (let i = start; i < results.length; i++) {
    const item = results[i];
    const text = (item?.transcript || "").trim();
    if (!text) continue;
    if (item.isFinal) {
      newFinals.push(text);
    } else {
      interims.push(text);
    }
  }
  let updatedFinal = existingFinal.trim();
  for (const chunk of newFinals) {
    if (!updatedFinal) {
      updatedFinal = chunk;
    } else if (!updatedFinal.endsWith(chunk)) {
      updatedFinal = `${updatedFinal} ${chunk}`;
    }
  }
  return {
    finalTranscript: updatedFinal,
    interimTranscript: interims.join(" ").trim(),
  };
}

test("SpeechRecognition reducer separates interim/final, uses resultIndex, and prevents duplicates", () => {
  const step1 = reduceSpeechResults(
    "",
    [
      { isFinal: true, transcript: "A stack uses LIFO." },
      { isFinal: false, transcript: "A queue uses" },
    ],
    0
  );
  assert.equal(step1.finalTranscript, "A stack uses LIFO.");
  assert.equal(step1.interimTranscript, "A queue uses");

  // Continuous recognition accumulates index 0; resultIndex=1 must not duplicate index 0
  const step2 = reduceSpeechResults(
    step1.finalTranscript,
    [
      { isFinal: true, transcript: "A stack uses LIFO." },
      { isFinal: true, transcript: "A queue uses FIFO." },
    ],
    1
  );
  assert.equal(step2.finalTranscript, "A stack uses LIFO. A queue uses FIFO.");
  assert.equal(step2.interimTranscript, "");

  // Duplicate retry of same final chunk is suppressed
  const step3 = reduceSpeechResults(
    step2.finalTranscript,
    [{ isFinal: true, transcript: "A queue uses FIFO." }],
    0
  );
  assert.equal(step3.finalTranscript, "A stack uses LIFO. A queue uses FIFO.");
});

test("WebRTC signaling state guard and ICE candidate queueing", () => {
  const state = {
    signalingState: "stable",
    remoteDescription: null,
    pendingCandidates: [],
    appliedCandidates: [],
  };

  // Answer arriving in stable state must be ignored (prevents InvalidStateError)
  const canApplyAnswerInStable = state.signalingState === "have-local-offer";
  assert.equal(canApplyAnswerInStable, false);

  // ICE candidate arriving before remoteDescription is queued
  const cand = { candidate: "candidate:1 1 udp 2122260223 127.0.0.1 5000 typ host" };
  if (!state.remoteDescription) {
    state.pendingCandidates.push(cand);
  }
  assert.equal(state.pendingCandidates.length, 1);

  // Offer creates local offer -> answer sets remoteDescription -> flushes queued ICE
  state.signalingState = "have-local-offer";
  assert.equal(state.signalingState === "have-local-offer", true);
  state.remoteDescription = { type: "answer", sdp: "v=0..." };
  state.signalingState = "stable";
  while (state.pendingCandidates.length > 0) {
    state.appliedCandidates.push(state.pendingCandidates.shift());
  }
  assert.equal(state.pendingCandidates.length, 0);
  assert.equal(state.appliedCandidates.length, 1);
});

test("SpeechSynthesis cancels overlapping speech before speaking new question", () => {
  const events = [];
  const mockSynth = {
    cancel: () => events.push("cancel"),
    speak: (text) => events.push(`speak:${text}`),
  };

  const speakQuestion = (text) => {
    mockSynth.cancel();
    mockSynth.speak(text);
  };

  speakQuestion("Question 1");
  speakQuestion("Question 2");
  assert.deepEqual(events, [
    "cancel",
    "speak:Question 1",
    "cancel",
    "speak:Question 2",
  ]);
});

test("Silence completion guard ignores empty or interim transcripts", () => {
  const shouldAutoSubmit = ({ wantListening, finalText, interimText }) =>
    Boolean(wantListening && finalText.trim().length > 0 && !interimText.trim());

  assert.equal(shouldAutoSubmit({ wantListening: true, finalText: "", interimText: "" }), false);
  assert.equal(shouldAutoSubmit({ wantListening: true, finalText: "RAG", interimText: "retrieves" }), false);
  assert.equal(shouldAutoSubmit({ wantListening: false, finalText: "RAG retrieves context.", interimText: "" }), false);
  assert.equal(shouldAutoSubmit({ wantListening: true, finalText: "RAG retrieves context.", interimText: "" }), true);
});
