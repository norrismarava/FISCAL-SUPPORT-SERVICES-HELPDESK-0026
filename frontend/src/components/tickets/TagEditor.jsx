import { useState, useEffect, useRef } from 'react';
import { tagService } from '../../services/api';
import { Tag, X, Plus, Check, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';

const TagChip = ({ tag, onRemove, editable }) => (
  <span
    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
    style={{ backgroundColor: tag.color + '22', color: tag.color, border: `1px solid ${tag.color}44` }}
  >
    {tag.name}
    {editable && onRemove && (
      <button onClick={() => onRemove(tag.id)} className="hover:opacity-70 transition-opacity ml-0.5">
        <X size={10} strokeWidth={3} />
      </button>
    )}
  </span>
);

export const TagDisplay = ({ tags = [] }) => {
  if (!tags.length) return <span className="text-xs text-gray-400 italic">No tags</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((t) => <TagChip key={t.id} tag={t} editable={false} />)}
    </div>
  );
};

export const TagEditor = ({ ticketId, currentTags = [], canEdit = false, onTagsChange }) => {
  const [editing, setEditing] = useState(false);
  const [allTags, setAllTags] = useState([]);
  const [selected, setSelected] = useState(currentTags.map((t) => t.id));
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const panelRef = useRef(null);

  useEffect(() => {
    setSelected(currentTags.map((t) => t.id));
  }, [currentTags]);

  useEffect(() => {
    if (editing && !allTags.length) {
      tagService.getAll().then((d) => setAllTags(d?.results || d || [])).catch(() => {});
    }
  }, [editing]);

  useEffect(() => {
    const handler = (e) => { if (panelRef.current && !panelRef.current.contains(e.target)) setEditing(false); };
    if (editing) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [editing]);

  const toggle = (id) => setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  const save = async () => {
    setSaving(true);
    try {
      const result = await tagService.setTicketTags(ticketId, selected);
      onTagsChange?.(result.tags);
      setEditing(false);
      toast.success('Tags updated');
    } catch {
      toast.error('Failed to update tags');
    } finally {
      setSaving(false);
    }
  };

  const filtered = allTags.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()));
  const displayTags = currentTags;

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5 flex-wrap">
        {displayTags.length > 0
          ? displayTags.map((t) => <TagChip key={t.id} tag={t} editable={false} />)
          : <span className="text-xs text-gray-400 italic">No tags</span>
        }
        {canEdit && (
          <button onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 text-xs text-green-700 hover:text-green-900 px-1.5 py-0.5 rounded-lg hover:bg-green-50 border border-green-200 transition-colors">
            <Pencil size={10} /> Edit
          </button>
        )}
      </div>

      {editing && (
        <div ref={panelRef}
          className="absolute z-30 mt-2 left-0 bg-white rounded-2xl shadow-2xl border border-gray-100 w-64 overflow-hidden">
          <div className="px-3 py-2 border-b border-gray-100 flex items-center gap-2">
            <Tag size={12} className="text-green-600" />
            <span className="text-xs font-bold text-gray-800">Set Tags</span>
          </div>
          <div className="px-3 py-2 border-b border-gray-50">
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tags…"
              className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-green-400 outline-none" />
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filtered.length === 0
              ? <p className="text-xs text-gray-400 text-center py-4">No tags found</p>
              : filtered.map((t) => (
                <button key={t.id} onClick={() => toggle(t.id)}
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-50 text-left transition-colors">
                  <div className="w-3.5 h-3.5 rounded border-2 flex items-center justify-center flex-shrink-0"
                    style={{ borderColor: t.color, backgroundColor: selected.includes(t.id) ? t.color : 'transparent' }}>
                    {selected.includes(t.id) && <Check size={8} strokeWidth={3} className="text-white" />}
                  </div>
                  <span className="text-xs font-medium text-gray-800 flex-1">{t.name}</span>
                  <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: t.color }} />
                </button>
              ))
            }
          </div>
          <div className="px-3 py-2 border-t border-gray-100 flex gap-2">
            <button onClick={() => setEditing(false)}
              className="flex-1 text-xs py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button onClick={save} disabled={saving}
              className="flex-1 text-xs py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-semibold transition-colors disabled:opacity-50">
              {saving ? 'Saving…' : 'Apply'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
