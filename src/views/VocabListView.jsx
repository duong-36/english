import React, { useState, useRef, useMemo, useEffect } from "react";
import {
  Upload, Trash2, FolderOpen, ArrowLeft, FileSpreadsheet,
  ChevronDown, ChevronUp, Volume2, Search, Plus, Pencil,
  Check, X, Star
} from "lucide-react";
import { speakWord } from "../utils/audio.js";

const BOOKMARKS_KEY = "engmaster-bookmarks";

const loadBookmarks = () => {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
};

export default function VocabListView({
  user,
  topics,
  selectedTopic,
  vocabList,
  isLoadingVocab,
  selectTopic,
  backToTopics,
  handleFileUpload,
  processFile,
  handleDeleteTopic,
  handleDeleteVocab,
  handleDeleteGroup,
  handleAddVocab,
  handleUpdateVocab,
  totalVocab,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [bookmarks, setBookmarks] = useState(() => loadBookmarks());
  const [showAddForm, setShowAddForm] = useState(false);
  const [newWord, setNewWord] = useState({ word: "", ipa: "", meaning: "" });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({ word: "", ipa: "", meaning: "" });
  const dropRef = useRef(null);

  useEffect(() => {
    setSearchQuery("");
    setOnlyBookmarked(false);
    setShowAddForm(false);
    setEditingId(null);
  }, [selectedTopic?.topic_id]);

  const toggleBookmark = (vocabId) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(vocabId)) next.delete(vocabId);
      else next.add(vocabId);
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(Array.from(next)));
      } catch { /* ignore */ }
      return next;
    });
  };

  const canModify = (topic) =>
    user && (user.role === "admin" || !topic?.user_id || Number(topic.user_id) === Number(user.user_id));

  const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const sortedSessions = useMemo(() => {
    const uniqueTopics = new Map();
    topics.forEach((topic) => {
      const key = `${topic.session_name || "Chủ điểm hệ thống"}|||${topic.topic_name}`;
      if (!uniqueTopics.has(key) || topic.topic_id > uniqueTopics.get(key).topic_id) {
        uniqueTopics.set(key, topic);
      }
    });

    const grouped = Array.from(uniqueTopics.values()).reduce((acc, topic) => {
      const groupName = topic.session_name || "Chủ điểm hệ thống";
      if (!acc[groupName]) acc[groupName] = [];
      acc[groupName].push(topic);
      return acc;
    }, {});

    return Object.entries(grouped)
      .map(([groupName, groupTopics]) => {
        groupTopics.sort((a, b) => a.topic_name.localeCompare(b.topic_name, undefined, { numeric: true }));
        return [groupName, groupTopics];
      })
      .sort((a, b) => {
        const matchA = a[0].match(/\d+/);
        const matchB = b[0].match(/\d+/);
        if (matchA && matchB) return parseInt(matchA[0], 10) - parseInt(matchB[0], 10);
        return a[0].localeCompare(b[0], undefined, { numeric: true });
      });
  }, [topics]);

  const filteredVocab = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vocabList.filter((item) => {
      if (onlyBookmarked && !bookmarks.has(item.vocabulary_id)) return false;
      if (!q) return true;
      return (
        (item.word || "").toLowerCase().includes(q) ||
        (item.meaning || "").toLowerCase().includes(q) ||
        (item.ipa || "").toLowerCase().includes(q)
      );
    });
  }, [vocabList, searchQuery, onlyBookmarked, bookmarks]);

  const submitAdd = async (e) => {
    e.preventDefault();
    if (!newWord.word.trim() || !newWord.meaning.trim() || !handleAddVocab) return;
    const ok = await handleAddVocab(selectedTopic.topic_id, newWord);
    if (ok) {
      setNewWord({ word: "", ipa: "", meaning: "" });
      setShowAddForm(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.vocabulary_id);
    setEditDraft({ word: item.word || "", ipa: item.ipa || "", meaning: item.meaning || "" });
  };

  const submitEdit = async (vocabId) => {
    if (!editDraft.word.trim() || !editDraft.meaning.trim() || !handleUpdateVocab) return;
    const ok = await handleUpdateVocab(vocabId, editDraft);
    if (ok) setEditingId(null);
  };

  if (selectedTopic) {
    const editable = canModify(selectedTopic);
    const bookmarkedCount = vocabList.filter((v) => bookmarks.has(v.vocabulary_id)).length;

    return (
      <div className="animate-slide-up">
        <div className="flex items-center justify-between gap-3 mb-4">
          <button
            onClick={backToTopics}
            className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-brand-600 transition-colors group"
          >
            <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> Danh sách
          </button>
          {editable && (
            <button
              onClick={() => setShowAddForm((s) => !s)}
              className="flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition-colors"
            >
              <Plus size={16} /> Thêm từ
            </button>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm mb-4">
          <div className="bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-5 flex items-center justify-between text-white">
            <div>
              <h2 className="text-xl font-bold">{selectedTopic.topic_name}</h2>
              <p className="text-brand-200 text-sm mt-0.5">
                {vocabList.length} từ vựng{bookmarkedCount > 0 ? ` • ${bookmarkedCount} từ khó` : ""}
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center font-bold text-xl">
              {filteredVocab.length}
            </div>
          </div>

          {showAddForm && editable && (
            <form
              onSubmit={submitAdd}
              className="p-4 bg-brand-50/60 dark:bg-brand-950/20 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-2.5"
            >
              <input
                type="text"
                placeholder="Từ tiếng Anh *"
                value={newWord.word}
                onChange={(e) => setNewWord((p) => ({ ...p, word: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-brand-500"
                required
              />
              <input
                type="text"
                placeholder="Phiên âm IPA"
                value={newWord.ipa}
                onChange={(e) => setNewWord((p) => ({ ...p, ipa: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono focus:outline-none focus:border-brand-500"
              />
              <input
                type="text"
                placeholder="Nghĩa tiếng Việt *"
                value={newWord.meaning}
                onChange={(e) => setNewWord((p) => ({ ...p, meaning: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-brand-500"
                required
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-colors"
                >
                  Lưu
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold"
                >
                  Hủy
                </button>
              </div>
            </form>
          )}

          {/* Thanh tìm kiếm & lọc từ khó */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm từ tiếng Anh, phiên âm hoặc nghĩa tiếng Việt..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-brand-500 text-slate-800 dark:text-white"
              />
            </div>
            <button
              onClick={() => setOnlyBookmarked((b) => !b)}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold border flex items-center justify-center gap-1.5 transition-colors shrink-0 ${
                onlyBookmarked
                  ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-300"
              }`}
            >
              <Star size={15} className={onlyBookmarked ? "fill-amber-400 text-amber-400" : ""} />
              Từ khó ({bookmarkedCount})
            </button>
          </div>

          {isLoadingVocab ? (
            <div className="p-6 space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 animate-pulse">
                  <div className="w-8 h-8 bg-slate-200 dark:bg-slate-800 rounded-lg"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3"></div>
                    <div className="h-3 bg-slate-100 dark:bg-slate-800/50 rounded w-1/2"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-4 px-4 text-xs font-bold text-slate-400 uppercase w-12 text-center">#</th>
                    <th className="py-4 px-4 text-xs font-bold text-slate-400 uppercase">Tiếng Anh</th>
                    <th className="py-4 px-4 text-xs font-bold text-slate-400 uppercase">Tiếng Việt</th>
                    <th className="py-4 px-4 w-28 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVocab.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-sm text-slate-400">
                        Không tìm thấy từ vựng phù hợp.
                      </td>
                    </tr>
                  ) : (
                    filteredVocab.map((item, index) => {
                      const isBookmarked = bookmarks.has(item.vocabulary_id);
                      const isEditing = editingId === item.vocabulary_id;

                      if (isEditing) {
                        return (
                          <tr key={item.vocabulary_id} className="border-b border-slate-100 dark:border-slate-800 bg-brand-50/40 dark:bg-brand-950/10">
                            <td className="py-3 px-4 text-center text-slate-400 text-sm">{index + 1}</td>
                            <td className="py-3 px-4">
                              <div className="flex flex-col sm:flex-row gap-1.5">
                                <input
                                  type="text"
                                  value={editDraft.word}
                                  onChange={(e) => setEditDraft((p) => ({ ...p, word: e.target.value }))}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm flex-1"
                                />
                                <input
                                  type="text"
                                  value={editDraft.ipa}
                                  placeholder="IPA"
                                  onChange={(e) => setEditDraft((p) => ({ ...p, ipa: e.target.value }))}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-mono sm:w-40"
                                />
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                value={editDraft.meaning}
                                onChange={(e) => setEditDraft((p) => ({ ...p, meaning: e.target.value }))}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                              />
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                onClick={() => submitEdit(item.vocabulary_id)}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg mr-1"
                                title="Lưu"
                              >
                                <Check size={16} />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                                title="Hủy"
                              >
                                <X size={16} />
                              </button>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={item.vocabulary_id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-brand-50/50 dark:hover:bg-brand-900/10 group">
                          <td className="py-3.5 px-4 text-center text-slate-400 text-sm">{index + 1}</td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                            <div className="flex items-center flex-wrap gap-2">
                              <span>{item.word}</span>
                              <button
                                onClick={(e) => { e.stopPropagation(); speakWord(item.word); }}
                                className="text-slate-400 hover:text-brand-500 transition-colors"
                                title="Nghe phát âm"
                              >
                                <Volume2 size={16} />
                              </button>
                              {item.ipa && (
                                <span className="text-xs font-normal text-brand-500 font-mono bg-brand-50 dark:bg-brand-900/30 px-2 py-0.5 rounded">
                                  {item.ipa}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{item.meaning}</td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              onClick={() => toggleBookmark(item.vocabulary_id)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                isBookmarked
                                  ? "text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                                  : "text-slate-300 hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 opacity-0 group-hover:opacity-100"
                              }`}
                              title={isBookmarked ? "Bỏ đánh dấu từ khó" : "Đánh dấu từ khó"}
                            >
                              <Star size={15} className={isBookmarked ? "fill-amber-400" : ""} />
                            </button>
                            {editable && (
                              <>
                                <button
                                  onClick={() => startEdit(item)}
                                  className="p-1.5 text-slate-300 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                                  title="Sửa từ"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  onClick={() => handleDeleteVocab(item.vocabulary_id, item.word)}
                                  className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                                  title="Xóa từ"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Kho Từ Vựng Của Bạn</h2>
        <p className="text-slate-500 mt-1">{topics.length} bộ đề • {totalVocab} từ vựng</p>
      </div>

      <div
        ref={dropRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative mb-8 border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
          isDragging ? "border-brand-500 bg-brand-50 scale-[1.01]" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-brand-300"
        }`}
      >
        <label className="absolute inset-0 cursor-pointer" htmlFor="excel-upload" />
        <input id="excel-upload" type="file" accept=".xlsx, .xls, .csv" className="hidden" onChange={handleFileUpload} />
        <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center transition-all ${isDragging ? "bg-brand-500 text-white shadow-lg" : "bg-brand-50 text-brand-500"}`}>
          <Upload size={28} />
        </div>
        <p className="font-semibold text-slate-700 dark:text-slate-300">Thả file Excel vào đây để thêm từ vựng</p>
      </div>

      {topics.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 py-16 text-center rounded-2xl border border-slate-200 dark:border-slate-800">
          <FolderOpen size={48} className="mx-auto text-slate-300 mb-4" />
          <p className="text-slate-500">Chưa có dữ liệu, hãy tải lên file Excel.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {sortedSessions.map(([groupName, groupTopics]) => (
            <FileGroup
              key={groupName}
              user={user}
              groupName={groupName}
              groupTopics={groupTopics}
              selectTopic={selectTopic}
              handleDeleteTopic={handleDeleteTopic}
              handleDeleteGroup={handleDeleteGroup}
              canModify={canModify}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FileGroup({ groupName, groupTopics, selectTopic, handleDeleteTopic, handleDeleteGroup, canModify }) {
  const [collapsed, setCollapsed] = useState(false);
  const totalWords = groupTopics.reduce((s, t) => s + Number(t.vocab_count || 0), 0);
  const canDeleteAll = groupTopics.every((t) => canModify(t));

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      <div
        className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800"
        onClick={() => setCollapsed(!collapsed)}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white">
            <FileSpreadsheet size={18} />
          </div>
          <div>
            <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">{groupName}</p>
            <p className="text-xs text-slate-500">{groupTopics.length} sheet • {totalWords} từ</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canDeleteAll && (
            <button
              onClick={(e) => { e.stopPropagation(); handleDeleteGroup(groupName, groupTopics); }}
              className="p-2 text-slate-300 hover:text-red-500 transition-colors"
              title="Xóa toàn bộ file"
            >
              <Trash2 size={16} />
            </button>
          )}
          <button className="text-slate-400 p-1">{collapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}</button>
        </div>
      </div>
      {!collapsed && (
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {groupTopics.map((topic) => (
            <div
              key={topic.topic_id}
              className="relative group bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 cursor-pointer hover:-translate-y-1 hover:shadow-md transition-all"
            >
              <div onClick={() => selectTopic(topic)} className="p-4 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white font-bold">
                  {topic.vocab_count}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{topic.topic_name}</p>
                </div>
              </div>
              {canModify(topic) && (
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteTopic(topic.topic_id, topic.topic_name); }}
                  className="absolute top-4 right-4 p-1.5 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all bg-white dark:bg-slate-700 rounded-lg shadow-sm"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
