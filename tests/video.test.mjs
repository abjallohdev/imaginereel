import assert from "node:assert/strict";
import test from "node:test";
import { videoFrom, youtubeId } from "../src/lib/video.ts";

test("reads the id from each YouTube address shape", () => {
  for (const address of [
    "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    "https://m.youtube.com/watch?t=10&v=aqz-KE-bpKQ",
    "https://youtu.be/aqz-KE-bpKQ?si=abc",
    "https://www.youtube.com/shorts/aqz-KE-bpKQ",
    "https://www.youtube.com/live/aqz-KE-bpKQ",
    "https://www.youtube.com/embed/aqz-KE-bpKQ",
  ]) {
    assert.equal(youtubeId(address), "aqz-KE-bpKQ", address);
  }
});

test("ignores addresses that are not a YouTube video", () => {
  for (const address of [
    "https://youtube.com.example.org/watch?v=aqz-KE-bpKQ",
    "https://www.youtube.com/@studio",
    "https://youtu.be/short",
    "not an address",
  ]) {
    assert.equal(youtubeId(address), null, address);
  }
});

test("chooses how to play each kind of link", () => {
  assert.equal(videoFrom("https://youtu.be/aqz-KE-bpKQ").kind, "youtube");
  assert.equal(videoFrom("https://cdn.example.org/reel.mp4?x=1").kind, "file");
  assert.equal(videoFrom("https://soundcloud.com/studio/track").kind, "link");
});
