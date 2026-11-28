import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CircleDot, Link2, Network, NotebookPen, Sparkles } from 'lucide-react';
import { Button, ContentCover, EmptyState, PageHeader, Tag } from '../components';
import { useLearning } from '../store';
import type { PageProps } from '../types';

export default function Knowledge({ navigate, openNoteEditor }: PageProps) {
  const { state } = useLearning();
  const topics = useMemo(() => {
    const map = new Map<string, { name: string; items: number; notes: number; total: number }>();
    state.items.forEach((item) => item.tags.forEach((name) => map.set(name, { name, items: (map.get(name)?.items ?? 0) + 1, notes: map.get(name)?.notes ?? 0, total: (map.get(name)?.total ?? 0) + 1 })));
    state.notes.forEach((note) => note.tags.forEach((name) => map.set(name, { name, items: map.get(name)?.items ?? 0, notes: (map.get(name)?.notes ?? 0) + 1, total: (map.get(name)?.total ?? 0) + 1 })));
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [state.items, state.notes]);
  const [selectedName, setSelectedName] = useState('');
  const selected = topics.find((topic) => topic.name === selectedName) ?? topics[0];
  const relatedNotes = state.notes.filter((note) => note.tags.includes(selected?.name));
  const relatedItems = state.items.filter((item) => item.tags.includes(selected?.name));
  const graphTopics = topics.slice(0, 9);
  const positions = graphTopics.map((topic, index) => index === 0
    ? { x: 50, y: 48 }
    : { x: 50 + Math.cos((index - 1) / Math.max(1, graphTopics.length - 1) * Math.PI * 2 - Math.PI / 2) * (index % 2 ? 35 : 29), y: 48 + Math.sin((index - 1) / Math.max(1, graphTopics.length - 1) * Math.PI * 2 - Math.PI / 2) * 34 });
  const connections = state.notes.reduce((sum, note) => sum + note.tags.length, 0) + state.items.reduce((sum, item) => sum + item.tags.length, 0);

  return <div className="page knowledge-page">
    <PageHeader title="知识关联" description="标签连接内容，笔记连接理解。看看不同知识在哪里相遇。" actions={<Button icon={NotebookPen} onClick={() => openNoteEditor()}>记录新想法</Button>} />
    <section className="knowledge-stats"><div><Network size={18} /><strong>{topics.length}</strong><span>知识主题</span></div><div><Link2 size={18} /><strong>{connections}</strong><span>内容连接</span></div><div><NotebookPen size={18} /><strong>{state.notes.length}</strong><span>可关联笔记</span></div><div><Sparkles size={18} /><strong>{state.notes.filter((note) => note.tags.length > 1).length}</strong><span>跨主题笔记</span></div></section>

    {topics.length ? <div className="knowledge-layout">
      <section className="knowledge-map-panel">
        <div className="section-heading"><div><h2>主题地图</h2><span>共同标签会自动形成关联</span></div><Tag><CircleDot size={12} />点击主题探索</Tag></div>
        <div className="knowledge-map" role="group" aria-label="知识主题关系图">
          <div className="map-grid" />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{graphTopics.slice(1).map((topic, index) => <line key={topic.name} x1="50" y1="48" x2={positions[index + 1].x} y2={positions[index + 1].y} className={selected?.name === topic.name ? 'active' : ''} />)}</svg>
          {graphTopics.map((topic, index) => <button key={topic.name} className={`knowledge-node ${selected?.name === topic.name ? 'selected' : ''} ${index === 0 ? 'central' : ''}`} style={{ left: `${positions[index].x}%`, top: `${positions[index].y}%` }} onClick={() => setSelectedName(topic.name)}><span>{topic.total}</span><strong>{topic.name}</strong><small>{topic.notes} 篇笔记</small></button>)}
        </div>
        <div className="map-legend"><span><i className="legend-central" />当前主题</span><span><i className="legend-related" />相关主题</span><span>线条表示共同标签</span></div>
      </section>

      <aside className="knowledge-detail">
        {selected && <><div className="topic-detail-heading"><span>当前主题</span><h2>{selected.name}</h2><p>{selected.items} 条学习内容，{selected.notes} 篇笔记</p></div><div className="topic-meter"><span style={{ width: `${selected.total / Math.max(1, topics[0].total) * 100}%` }} /></div><Button variant="primary" icon={NotebookPen} onClick={() => openNoteEditor()}>写一篇相关笔记</Button>
          <div className="side-subheading"><span>相关内容</span><small>{relatedItems.length}</small></div>
          {relatedItems.slice(0, 4).map((item) => <button className="knowledge-item" key={item.id} onClick={() => navigate('reader', item.id)}><ContentCover item={item} small /><span><strong>{item.title}</strong><small>{item.author}</small></span><ArrowRight size={15} /></button>)}
          {!relatedItems.length && <p className="topic-empty">还没有关联内容，在内容库中为它添加这个标签。</p>}
        </>}
      </aside>
    </div> : <EmptyState icon={Network} title="知识地图等待第一次连接" description="给内容或笔记添加标签后，主题之间的关系会出现在这里。" />}

    <section className="discover-section">
      <div className="section-heading"><div><h2>从已有笔记发现连接</h2><span>跨主题的笔记，往往是新理解的起点</span></div></div>
      {state.notes.filter((note) => note.tags.length > 1).slice(0, 4).map((note) => <button className="discover-item" key={note.id} onClick={() => openNoteEditor(note)}><div className="discover-icon"><BookOpen size={18} /></div><div><h3>{note.title}</h3><div>{note.tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}</div></div><span>打开笔记 <ArrowRight size={14} /></span></button>)}
      {!state.notes.some((note) => note.tags.length > 1) && <EmptyState icon={Link2} title="还没有跨主题笔记" description="给同一条笔记添加两个以上标签，就能建立新的连接。" />}
    </section>
  </div>;
}
