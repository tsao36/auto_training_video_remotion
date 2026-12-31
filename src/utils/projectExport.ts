import {chapterTimes,stamp,scorecard} from './episode';
import {projectFrames,sceneTimeline} from './teachingTimeline';
import type { RenderedVideoRecord, TrainingProject } from '../types/training';
import { generateProjectCaptions, serializeCaptions } from './captions';
import { captureSeriesTemplate } from './seriesTemplates';

export interface ProjectExportManifest {
  formatVersion: 1;
  exportedAt: string;
  project: {
    id: string;
    title: string;
    sceneCount: number;
    durationSeconds: number;
  };
  files: string[];
  assets: Array<{ originalUrl: string; archivePath: string; bytes: number }>;
  included: {
    editableProject: true;
    captions: true;
    uploadMetadata: true;
    seriesTemplate: true;
    renderedVideo: boolean;
    assets: boolean;
  };
}

const LOCAL_ASSET_PREFIXES = ['/audio/', '/music/', '/pptx-media/', '/reference-images/'] as const;

function collectLocalAssetUrls(value: unknown, found = new Set<string>()): Set<string> {
  if (typeof value === 'string' && LOCAL_ASSET_PREFIXES.some((prefix) => value.startsWith(prefix))) {
    found.add(value.split(/[?#]/)[0]);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectLocalAssetUrls(item, found));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => collectLocalAssetUrls(item, found));
  }
  return found;
}

export async function buildProjectExportZip(params: {
  project: TrainingProject;
  renderedVideo?: Blob;
  latestRender?: RenderedVideoRecord;
}): Promise<Blob> {
  const { project, renderedVideo, latestRender } = params;
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const captions = generateProjectCaptions(project.scenes);
  const exportProject: TrainingProject = {
    ...project,
    llmConfig: project.llmConfig ? { ...project.llmConfig, apiKey: '' } : undefined,
    ttsConfig: {
      ...project.ttsConfig,
      openformosa: { ...project.ttsConfig.openformosa, apiKey: '' },
      mingTts: { ...project.ttsConfig.mingTts, apiKey: '' },
      ...(project.ttsConfig.omniVoice
        ? { omniVoice: { ...project.ttsConfig.omniVoice, apiKey: '' } }
        : {}),
      ...(project.ttsConfig.mossTts
        ? { mossTts: { ...project.ttsConfig.mossTts, apiKey: '' } }
        : {}),
    },
  };
  const projectJson = JSON.stringify(exportProject, null, 2);
  const srt = serializeCaptions(captions, 'srt');
  const vtt = serializeCaptions(captions, 'vtt');
  let elapsedSeconds = 0;
  const chapters = project.scenes.map((scene) => {
    const seconds = sceneTimeline(scene).frames/30;
    const chapter = { seconds: elapsedSeconds, title: scene.chapterTitle || scene.title };
    elapsedSeconds += seconds;
    return chapter;
  }).filter((chapter, index, all) => index === 0 || chapter.title !== all[index - 1].title);
  const uniqueTakeaways = [...new Set(project.scenes.flatMap((scene) => scene.keyPoints))]
    .filter(Boolean)
    .slice(0, 12);
  const uploadMetadata = {
    titleOptions: [
      project.title,
      `${project.title}｜完整教學`,
      `${project.title}：重點一次看懂`,
    ],
    description: [
      project.subtitle,
      '',
      ...uniqueTakeaways.slice(0, 3).map((item) => `• ${item}`),
      '',
      chapters.map(({ seconds, title }) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} ${title}`).join('\n'),
    ].join('\n'),
    chapters,
    tags: uniqueTakeaways,
    sourceUrls: project.brief?.sourceUrls ?? [],
    language: project.language ?? 'zh-TW',
    approval: {
      brief: project.productionReview?.brief ?? { status: 'pending' },
      final: project.productionReview?.final ?? { status: 'pending' },
      approvedScenes: project.scenes.filter((scene) =>
        scene.review?.script.status === 'approved' &&
        scene.review?.storyboard.status === 'approved' &&
        scene.review?.voice.status === 'approved'
      ).length,
      totalScenes: project.scenes.length,
    },
  };
  const files = [
    'project.json',
    'captions/project.srt',
    'captions/project.vtt',
    'upload/metadata.json',
    'upload/description.txt',
    'templates/series-template.json',
  ];

  if (project.episode) {
    const { outline, metrics, brief } = project.episode;
    const times = chapterTimes(project);
    const publicLinks = brief.sources
      .filter((p) => /^https?:/.test(p.location))
      .map((p) => p.location.split(' · ')[0]);
    Object.assign(uploadMetadata, {
      titleOptions: outline.titles,
      thumbnailConcepts: outline.thumbnails,
      tags: outline.keywords,
      description: [
        outline.description,
        '',
        ...times.map((t) => stamp(t.start) + ' ' + t.title),
        '',
        outline.next,
      ].join('\n'),
      chapters: times.map((t) => ({ seconds: t.start, title: t.title })),
      sourceUrls: [...new Set(publicLinks)],
      nextEpisode: outline.next,
    });
    const extras: Record<string, string> = {
      'upload/transcript.txt': project.scenes.map((s) => s.script).join('\n\n'),
      'upload/summary.txt': [
        outline.objective,
        ...outline.chapters.map((c) => [c.title, c.outcome, c.challenge, c.answer].join('\n')),
      ].join('\n\n'),
      'upload/thumbnails.txt': outline.titles
        .map((title, i) => title + '\n' + outline.thumbnails[i])
        .join('\n\n'),
      'upload/shorts.txt': times
        .map((t) => stamp(t.start) + ' · ' + t.title + '\n' + project.scenes[t.index].script)
        .join('\n\n'),
      'metadata/evidence.json': JSON.stringify(
        outline.chapters.map((c) => ({
          title: c.title,
          claims: c.claims.map((x) => ({
            ...x,
            location: brief.sources.find((s) => s.id === x.source)?.location,
          })),
        })),
        null,
        2,
      ),
      'metadata/quality.json': JSON.stringify(
        {
          scorecard: scorecard(project),
          metrics,
          boardWallSeconds: project.episode.boardWallSeconds,
          audioWallSeconds: project.episode.audioWallSeconds,
        },
        null,
        2,
      ),
    };
    for (const [file, value] of Object.entries(extras)) {
      zip.file(file, value);
      files.push(file);
    }
  }
  zip.file('project.json', projectJson);
  zip.file('captions/project.srt', srt);
  zip.file('captions/project.vtt', vtt);
  zip.file('upload/metadata.json', JSON.stringify(uploadMetadata, null, 2));
  zip.file('upload/description.txt', uploadMetadata.description);
  zip.file('templates/series-template.json', JSON.stringify(captureSeriesTemplate(project), null, 2));

  const assetRecords: ProjectExportManifest['assets'] = [];
  for (const [index, assetUrl] of [...collectLocalAssetUrls(exportProject)].entries()) {
    const response = await fetch(assetUrl);
    if (!response.ok) throw new Error(`Unable to package referenced asset: ${assetUrl}`);
    const blob = await response.blob();
    const prefix = assetUrl.startsWith('/audio/')
      ? 'audio'
      : assetUrl.startsWith('/music/')
      ? 'music'
      : assetUrl.startsWith('/reference-images/')
      ? 'reference-images'
      : 'pptx-media';
    const originalName = assetUrl.split('/').pop() || `asset-${index}`;
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const archivePath = `assets/${prefix}/${String(index + 1).padStart(3, '0')}-${safeName}`;
    zip.file(archivePath, blob);
    files.push(archivePath);
    assetRecords.push({ originalUrl: assetUrl, archivePath, bytes: blob.size });
  }

  if (renderedVideo) {
    zip.file('video/project.mp4', renderedVideo);
    files.push('video/project.mp4');
  }

  const manifest: ProjectExportManifest = {
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    project: {
      id: project.id,
      title: project.title,
      sceneCount: project.scenes.length,
      durationSeconds: projectFrames(project.scenes)/30,
    },
    files: [...files, 'manifest.json'],
    assets: assetRecords,
    included: {
      editableProject: true,
      captions: true,
      uploadMetadata: true,
      seriesTemplate: true,
      renderedVideo: Boolean(renderedVideo),
      assets: assetRecords.length > 0,
    },
  };
  if (latestRender) {
    zip.file('metadata/render.json', JSON.stringify(latestRender, null, 2));
    manifest.files.push('metadata/render.json');
  }
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
