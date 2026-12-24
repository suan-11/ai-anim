import React from 'react';
import { Audio } from '@remotion/media';
import { Sequence } from 'remotion';
import { MusicLayer } from '../../audio/MusicLayer';
import { safeMusicFadeSec } from '../compiler/timing.mjs';
import { resolveTaskAudio, resolveTheaterSfx } from '../assets';
import type { CompiledTheater } from '../types';

type TheaterAudioLayerProps = {
  taskId: string;
  compiled: CompiledTheater;
  /** Preview mode mounts live <Audio> tags; full-length CLI export disables previewAudio and muxes offline PCM mix. */
  previewAudio?: boolean;
};

export const TheaterAudioLayer: React.FC<TheaterAudioLayerProps> = ({
  taskId,
  compiled,
  previewAudio = true,
}) => {
  if (!previewAudio) return null;

  const bgmUrl = compiled.bgm ? resolveTaskAudio(taskId, compiled.bgm.src) : null;
  const bgmFade = safeMusicFadeSec(compiled.duration, 0.5, 0.8);
  const sfxClipFrames = Math.max(10, Math.round(compiled.fps * 0.6));

  return (
    <>
      {bgmUrl && compiled.bgm ? (
        <MusicLayer
          musicSrc={bgmUrl}
          windows={compiled.voWindows.map((w) => ({ start: w.start, end: w.end }))}
          duckLevel={0.25}
          volume={compiled.bgm.volume}
          loop={compiled.bgm.loop}
          fadeIn={bgmFade.fadeIn}
          fadeOut={bgmFade.fadeOut}
        />
      ) : null}

      {compiled.voWindows.map((vo, idx) => {
        const voUrl = resolveTaskAudio(taskId, vo.src);
        if (!voUrl) return null;
        const from = Math.max(0, Math.round(vo.start * compiled.fps));
        const durFrames = Math.max(1, Math.round((vo.end - vo.start) * compiled.fps));
        return (
          <Sequence key={`vo-${vo.id}-${idx}`} from={from} durationInFrames={durFrames} layout="none">
            <Audio src={voUrl} volume={1} />
          </Sequence>
        );
      })}

      {compiled.sfxEvents.map((ev, idx) => {
        const sfxUrl = resolveTheaterSfx(ev.id, taskId);
        if (!sfxUrl) return null;
        return (
          <Sequence key={`sfx-${idx}-${ev.frame}-${ev.id}`} from={ev.frame} durationInFrames={sfxClipFrames} layout="none">
            <Audio src={sfxUrl} volume={ev.volume} playbackRate={ev.rate} />
          </Sequence>
        );
      })}
    </>
  );
};
