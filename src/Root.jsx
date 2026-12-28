import React from 'react';
import { Composition } from 'remotion';
import { DynamicShortVideo, ThumbnailCover } from './DynamicShortVideo';

export const RemotionRoot = () => {
  return (
    <>
    <Composition
      id="Thumbnail"
      component={ThumbnailCover}
      durationInFrames={30}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ title: 'AWAS QRIS PALSU!', ribbon: 'SALDO LUDES TERKURAS!', badge: 'PENIPUAN DIGITAL', brand: 'INFINITE IT', scene: null, seed: 7, refMode: false }}
    />
    <Composition
      id="DynamicShort"
      component={DynamicShortVideo}
      durationInFrames={900}
      fps={30}
      width={1080}
      height={1920}
      calculateMetadata={({ props }) => {
        const sec = Number(props.durationInSeconds) || 30;
        return {
          durationInFrames: Math.max(90, Math.ceil(sec * 30)),
        };
      }}
      defaultProps={{
        audioFile: '',
        bgmFile: '',
        sfxFile: '',
        durationInSeconds: 30,
        voiceDurationSec: 0,
        topicBadge: 'EDUKASI IT',
        hookText: 'JANGAN CAS DI SINI!',
        place: 'modern_studio',
        stageMode: 'presenter_stage',
        scenes: [],
        subtitles: [],
        outroTitle: 'Simpan Video Ini Supaya Gak Salah Paham Lagi!',
        outroDesc: 'Follow INFINITE IT untuk edukasi teknologi harian.',
      }}
    />
    <Composition
      id="LongStory"
      component={DynamicShortVideo}
      durationInFrames={7200}
      fps={24}
      width={1920}
      height={1080}
      calculateMetadata={({ props }) => {
        const sec = Number(props.durationInSeconds) || 240;
        return { durationInFrames: Math.max(240, Math.ceil(sec * 24)) };
      }}
      defaultProps={{
        audioFile: '',
        bgmFile: '',
        sfxFile: '',
        durationInSeconds: 240,
        voiceDurationSec: 0,
        topicBadge: 'EDUKASI IT',
        hookText: '',
        place: 'modern_studio',
        stageMode: 'presenter_stage',
        scenes: [],
        subtitles: [],
        outroTitle: 'Menurut Kamu Gimana? Tulis di Komentar!',
        outroDesc: 'Follow INFINITE IT untuk cerita teknologi berikutnya.',
      }}
    />
    </>
  );
};
