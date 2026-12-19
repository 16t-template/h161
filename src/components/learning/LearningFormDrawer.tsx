import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Save,
  Upload,
  Image as ImageIcon,
  Link2,
  Trash2,
  Plus,
  Star,
  Pin,
  ExternalLink,
  BookOpen,
  Edit3,
  Tag,
  PanelRightClose,
  PanelRight,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  AlertTriangle,
} from 'lucide-react';
import {
  LearningEntry,
  LearningLink,
  LearningSourceType,
  MasteryLevel,
  DifficultyLevel,
} from '../../types/learning';
import { LEARNING_SOURCE_TYPES } from '../../data/learning';
import { catboxService } from '../../services/catboxService';
import { MarkdownRenderer } from '../notes/MarkdownRenderer';
import { generateId } from '../../utils/idGenerator';
import { formatDate, toInputDateValue } from '../../utils/dateUtils';
import { ModuleTabSwitcher, ModuleTabSwitcherProps } from '../common/ModuleTabSwitcher';
import { resolveTitle, titleFromContent } from '../../utils/titleFallback';

interface LearningFormDrawerProps {
  isOpen: boolean;
  defaultDate?: string;
  moduleTabSwitcher?: ModuleTabSwitcherProps;
  onClose: () => void;
  onSave: (entry: LearningEntry) => void;
  initialEntry?: LearningEntry | null;
  allEntries?: LearningEntry[];
}

export const LearningFormDrawer: React.FC<LearningFormDrawerProps> = ({
  isOpen,
  defaultDate,
  moduleTabSwitcher,
  onClose,
  onSave,
  initialEntry,
  allEntries = [],
}) => {
  const isEditing = !!initialEntry;
  type DrawerWidthMode = 'narrow' | 'normal' | 'wide' | 'fullscreen';
  const [widthMode, setWidthMode] = useState<DrawerWidthMode>('wide');
  const [prevWidthMode, setPrevWidthMode] = useState<DrawerWidthMode>('wide');

  const toggleFullscreen = () => {
    if (widthMode === 'fullscreen') {
      setWidthMode(prevWidthMode || 'wide');
    } else {
      setPrevWidthMode(widthMode);
      setWidthMode('fullscreen');
    }
  };

  const getWidthStyle = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return '100vw';
    }
    switch (widthMode) {
      case 'narrow':
        return 'min(560px, 100vw)';
      case 'normal':
        return 'min(780px, 100vw)';
      case 'wide':
        return 'min(1080px, 100vw)';
      case 'fullscreen':
      default:
        return '100vw';
    }
  };

  // Form states
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [sourceType, setSourceType] = useState<LearningSourceType>('Khóa học');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [links, setLinks] = useState<LearningLink[]>([]);
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [masteryLevel, setMasteryLevel] = useState<MasteryLevel>('learning');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [rating, setRating] = useState(5);
  const [entryDate, setEntryDate] = useState(() => toInputDateValue(new Date()));
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [color, setColor] = useState('#8b5cf6');
  const [coverUrl, setCoverUrl] = useState('');
  const [images, setImages] = useState<string[]>([]);

  // UI tabs in editor
  const [editorMode, setEditorMode] = useState<'write' | 'preview' | 'split'>('write');
  const [isUploading, setIsUploading] = useState(false);
  const [pasteToast, setPasteToast] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [showImageUrlInput, setShowImageUrlInput] = useState(false);

  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);

  const prevIsOpenRef = useRef(false);
  const prevEditIdRef = useRef<string | null | undefined>(undefined);
  const initialValuesRef = useRef<any>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Initialize or reset form
  useEffect(() => {
    if (!isOpen) {
      prevIsOpenRef.current = false;
      return;
    }

    const currentEditId = initialEntry ? (initialEntry.id || initialEntry.code) : null;
    const justOpened = !prevIsOpenRef.current;
    const editTargetChanged = currentEditId !== prevEditIdRef.current;

    // Only initialize when drawer is freshly opened or editing entry changed
    if (!justOpened && !editTargetChanged) {
      return;
    }

    prevIsOpenRef.current = true;
    prevEditIdRef.current = currentEditId;

    if (initialEntry) {
      setTitle(initialEntry.title || '');
      setSummary(initialEntry.summary || '');
      setContent(initialEntry.content || '');

      setTags(initialEntry.tags || []);
      setSourceType(initialEntry.sourceType || 'Khóa học');
      setSourceName(initialEntry.sourceName || '');
      setSourceUrl(initialEntry.sourceUrl || '');
      setLinks(initialEntry.links || []);
      setMasteryLevel(initialEntry.masteryLevel || 'learning');
      setDifficulty(initialEntry.difficulty || 'intermediate');
      setRating(initialEntry.rating ?? 5);
      setEntryDate(toInputDateValue(initialEntry.entryDate) || toInputDateValue(new Date()));
      setNextReviewDate(toInputDateValue(initialEntry.nextReviewDate));
      setIsPinned(initialEntry.isPinned || false);
      setColor(initialEntry.color || '#8b5cf6');
      setCoverUrl(initialEntry.coverUrl || '');
      setImages(initialEntry.images || []);
      initialValuesRef.current = {
        title: initialEntry.title || '',
        summary: initialEntry.summary || '',
        content: initialEntry.content || '',
        tags: initialEntry.tags || [],
        sourceType: initialEntry.sourceType || 'Khóa học',
        sourceName: initialEntry.sourceName || '',
        sourceUrl: initialEntry.sourceUrl || '',
        links: initialEntry.links || [],
        masteryLevel: initialEntry.masteryLevel || 'learning',
        difficulty: initialEntry.difficulty || 'intermediate',
        rating: initialEntry.rating ?? 5,
        entryDate: toInputDateValue(initialEntry.entryDate) || toInputDateValue(new Date()),
        nextReviewDate: toInputDateValue(initialEntry.nextReviewDate),
        isPinned: initialEntry.isPinned || false,
        coverUrl: initialEntry.coverUrl || '',
        images: initialEntry.images || [],
      };
    } else {
      setTitle('');
      setSummary('');
      setContent('');

      setTags([]);
      setTagInput('');
      setSourceType('Khóa học');
      setSourceName('');
      setSourceUrl('');
      setLinks([]);
      setNewLinkTitle('');
      setNewLinkUrl('');
      setMasteryLevel('learning');
      setDifficulty('intermediate');
      setRating(5);
      setEntryDate(defaultDate ? toInputDateValue(defaultDate) : toInputDateValue(new Date()));
      setNextReviewDate('');
      setIsPinned(false);
      setColor('#8b5cf6');
      setCoverUrl('');
      setImages([]);
      initialValuesRef.current = null;
    }
    setEditorMode('write');
  }, [initialEntry, isOpen, defaultDate]);

  const isDirty = useMemo(() => {
    if (!isEditing) {
      return Boolean(
        title.trim() !== '' ||
        summary.trim() !== '' ||
        content.trim() !== '' ||
        tags.length > 0 ||
        sourceName.trim() !== '' ||
        sourceUrl.trim() !== '' ||
        links.length > 0 ||
        images.length > 0 ||
        coverUrl !== '' ||
        isPinned ||
        nextReviewDate !== ''
      );
    }
    if (!initialValuesRef.current) return false;
    const init = initialValuesRef.current;
    return (
      title !== init.title ||
      summary !== init.summary ||
      content !== init.content ||
      sourceType !== init.sourceType ||
      sourceName !== init.sourceName ||
      sourceUrl !== init.sourceUrl ||
      masteryLevel !== init.masteryLevel ||
      difficulty !== init.difficulty ||
      rating !== init.rating ||
      entryDate !== init.entryDate ||
      nextReviewDate !== init.nextReviewDate ||
      isPinned !== init.isPinned ||
      coverUrl !== init.coverUrl ||
      JSON.stringify(tags) !== JSON.stringify(init.tags) ||
      JSON.stringify(links) !== JSON.stringify(init.links) ||
      JSON.stringify(images) !== JSON.stringify(init.images)
    );
  }, [
    isEditing,
    title,
    summary,
    content,
    sourceType,
    sourceName,
    sourceUrl,
    masteryLevel,
    difficulty,
    rating,
    entryDate,
    nextReviewDate,
    isPinned,
    coverUrl,
    tags,
    links,
    images,
  ]);

  const handleRequestClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  // Upload image to Catbox
  const uploadImageFile = async (file: File): Promise<string> => {
    try {
      return await catboxService.uploadFile(file);
    } catch (err) {
      console.warn('Catbox upload failed, fallback to data URL:', err);
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve((e.target?.result as string) || '');
        reader.readAsDataURL(file);
      });
    }
  };

  // Clipboard Paste Image Handler (Ctrl + V)
  const processPastedImage = async (file: File) => {
    setIsUploading(true);
    setPasteToast('☁️ Đang tải ảnh Clipboard lên Catbox...');
    try {
      const url = await uploadImageFile(file);
      if (url) {
        setImages((prev) => [...prev, url]);
        // Insert markdown into cursor position
        const textarea = contentTextareaRef.current;
        if (textarea) {
          const start = textarea.selectionStart;
          const end = textarea.selectionEnd;
          const imgMarkdown = `\n![Hình ảnh kiến thức](${url})\n`;
          const newContent = content.substring(0, start) + imgMarkdown + content.substring(end);
          setContent(newContent);
        } else {
          setContent((prev) => `${prev}\n![Hình ảnh kiến thức](${url})\n`);
        }
        setPasteToast('✅ Đã tải ảnh lên Catbox & chèn vào bài học (Ctrl+V)!');
      }
    } catch {
      setPasteToast('❌ Tải ảnh thất bại!');
    } finally {
      setIsUploading(false);
      setTimeout(() => setPasteToast(null), 3000);
    }
  };

  // Window-level Ctrl+V paste listener
  useEffect(() => {
    if (!isOpen) return;
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf('image') !== -1) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            processPastedImage(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [isOpen, content]);

  // Handle Cover File Upload
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setPasteToast('☁️ Đang tải ảnh bìa lên Catbox...');
    try {
      const url = await uploadImageFile(file);
      setCoverUrl(url);
      setPasteToast('✅ Đã lưu ảnh bìa lên Catbox!');
    } catch {
      setPasteToast('❌ Lỗi tải ảnh bìa');
    } finally {
      setIsUploading(false);
      setTimeout(() => setPasteToast(null), 3000);
    }
  };

  // Handle Multiple Images Upload to Catbox
  const handleMultipleImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setIsUploading(true);
    setPasteToast(`☁️ Đang tải ${files.length} ảnh lên Catbox...`);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await uploadImageFile(file);
        if (url) {
          uploadedUrls.push(url);
        }
      }
      if (uploadedUrls.length > 0) {
        setImages((prev) => [...prev, ...uploadedUrls]);
        if (!coverUrl) {
          setCoverUrl(uploadedUrls[0]);
        }
        // Insert markdown for each image into content
        const markdownToAdd = uploadedUrls.map((u) => `\n![Hình ảnh kiến thức](${u})\n`).join('');
        setContent((prev) => prev + markdownToAdd);
        setPasteToast(`✅ Đã tải lên ${uploadedUrls.length} ảnh thành công!`);
      }
    } catch {
      setPasteToast('❌ Lỗi tải ảnh');
    } finally {
      setIsUploading(false);
      setTimeout(() => setPasteToast(null), 3000);
      if (e.target) e.target.value = '';
    }
  };

  // Add External Image URL
  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, trimmed]);
    const imgMarkdown = `\n![Hình ảnh tham khảo](${trimmed})\n`;
    setContent((prev) => prev + imgMarkdown);
    setImageUrlInput('');
    setShowImageUrlInput(false);
  };

  // Extract all existing unique tags from previous learning entries + presets
  const suggestedTags = useMemo(() => {
    const defaultList = [
      'Frontend',
      'Backend',
      'React',
      'TypeScript',
      'AI',
      'Kinh doanh',
      'Marketing',
      'Quản trị',
      'CleanCode',
      'Tài chính',
      'Kỹ năng mềm',
    ];
    const tagMap = new Map<string, number>();

    (allEntries || []).forEach((item) => {
      if (Array.isArray(item.tags)) {
        item.tags.forEach((t) => {
          const trimmed = t.trim();
          if (trimmed) {
            const existingKey = Array.from(tagMap.keys()).find(
              (k) => k.toLowerCase() === trimmed.toLowerCase()
            );
            if (existingKey) {
              tagMap.set(existingKey, (tagMap.get(existingKey) || 0) + 1);
            } else {
              tagMap.set(trimmed, 1);
            }
          }
        });
      }
    });

    defaultList.forEach((def) => {
      const existingKey = Array.from(tagMap.keys()).find(
        (k) => k.toLowerCase() === def.toLowerCase()
      );
      if (!existingKey) {
        tagMap.set(def, 0);
      }
    });

    return Array.from(tagMap.keys()).sort((a, b) => {
      const freqA = tagMap.get(a) || 0;
      const freqB = tagMap.get(b) || 0;
      if (freqB !== freqA) return freqB - freqA;
      return a.localeCompare(b, 'vi');
    });
  }, [allEntries]);

  // Filter out tags already added
  const unselectedSuggestions = useMemo(() => {
    return suggestedTags.filter(
      (sug) => !tags.some((t) => t.toLowerCase() === sug.toLowerCase())
    );
  }, [suggestedTags, tags]);

  // Filter suggestions based on tagInput search query
  const filteredSuggestions = useMemo(() => {
    const q = tagInput.trim().toLowerCase();
    if (!q) return unselectedSuggestions;
    return unselectedSuggestions.filter((sug) => sug.toLowerCase().includes(q));
  }, [unselectedSuggestions, tagInput]);

  // Add Tag
  const handleAddTag = (tagToAdd?: string) => {
    const raw = tagToAdd || tagInput;
    const clean = raw.trim().replace(/^#/, '');
    if (clean && !tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTags([...tags, clean]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (t: string) => {
    setTags(tags.filter((item) => item !== t));
  };

  // Add Link
  const handleAddLink = () => {
    if (!newLinkUrl.trim()) return;
    const newLink: LearningLink = {
      id: generateId('link'),
      title: newLinkTitle.trim() || newLinkUrl.trim(),
      url: newLinkUrl.trim().startsWith('http') ? newLinkUrl.trim() : `https://${newLinkUrl.trim()}`,
    };
    setLinks([...links, newLink]);
    setNewLinkTitle('');
    setNewLinkUrl('');
  };

  const handleRemoveLink = (id: string) => {
    setLinks(links.filter((l) => l.id !== id));
  };

  // Save
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTitle(title, content)) {
      alert('Vui lòng nhập tiêu đề hoặc nội dung kiến thức / bài học.');
      return;
    }

    const finalCode = initialEntry?.code || `HH-${String(Date.now()).slice(-4)}`;
    const finalId = initialEntry?.id || generateId('learn');

    const entryPayload: LearningEntry = {
      id: finalId,
      code: finalCode,
      title: resolveTitle(title, content),
      summary: summary.trim(),
      content: content.trim(),
      category: '',
      tags,
      sourceType,
      sourceName: sourceName.trim(),
      sourceUrl: sourceUrl.trim()
        ? sourceUrl.trim().startsWith('http')
          ? sourceUrl.trim()
          : `https://${sourceUrl.trim()}`
        : '',
      links,
      images,
      coverUrl,
      masteryLevel,
      difficulty,
      rating,
      entryDate: formatDate(entryDate),
      nextReviewDate: nextReviewDate ? formatDate(nextReviewDate) : undefined,
      isPinned,
      color,
      createdAt: initialEntry?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(entryPayload);
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 transition-opacity animate-in fade-in duration-200"
        onClick={handleRequestClose}
      />

      {/* Main Drawer Container */}
      <div
        className="fixed inset-y-0 right-0 z-50 flex flex-col bg-card shadow-2xl border-l border-border transition-all duration-200 ease-in-out"
        style={{
          width: getWidthStyle(),
          maxWidth: '100vw',
          transform: 'none',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 border-b border-border bg-card shrink-0 px-4 sm:px-6 h-16"
          style={{
            paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
            paddingBottom: '0.5rem',
          }}
        >
          {/* Title */}
          <div className="flex items-center gap-2.5 min-w-0 w-[240px] sm:w-[260px] shrink-0">
            <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-foreground leading-tight truncate">
                {isEditing ? `Chỉnh sửa: ${initialEntry.code}` : 'Thêm kiến thức mới'}
              </h2>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                Ghi chép bài học & kinh nghiệm
              </p>
            </div>
          </div>

          {/* Module Tabs (Desktop / Tablet) */}
          <div className="hidden sm:flex items-center justify-center flex-1 px-2 min-w-0">
            {moduleTabSwitcher && !isEditing && (
              <ModuleTabSwitcher
                activeModule={moduleTabSwitcher.activeModule}
                onChangeModule={moduleTabSwitcher.onChangeModule}
              />
            )}
          </div>

          {/* Width Controls & Close */}
          <div className="flex items-center justify-end gap-1 w-[240px] sm:w-[260px] shrink-0">
            {/* Width Switcher (Tablet/Desktop) */}
            <div
              role="group"
              aria-label="Bề rộng ngăn bên"
              className="hidden sm:flex items-center gap-0.5 shrink-0 rounded-xl border border-border p-0.5 bg-muted/20"
            >
              <button
                type="button"
                aria-pressed={widthMode === 'narrow'}
                aria-label="Hẹp"
                title="Hẹp (560px)"
                onClick={() => setWidthMode('narrow')}
                className={`p-1.5 rounded-lg transition-colors active:scale-95 hover:bg-muted hover:text-foreground ${
                  widthMode === 'narrow' ? 'bg-card text-foreground shadow-2xs font-bold' : 'text-muted-foreground'
                }`}
              >
                <PanelRightClose className="w-4 h-4 stroke-[2.5px]" />
              </button>
              <button
                type="button"
                aria-pressed={widthMode === 'normal'}
                aria-label="Chuẩn"
                title="Chuẩn (780px)"
                onClick={() => setWidthMode('normal')}
                className={`p-1.5 rounded-lg transition-colors active:scale-95 hover:bg-muted hover:text-foreground ${
                  widthMode === 'normal' ? 'bg-card text-foreground shadow-2xs font-bold' : 'text-muted-foreground'
                }`}
              >
                <PanelRight className="w-4 h-4 stroke-[2.5px]" />
              </button>
              <button
                type="button"
                aria-pressed={widthMode === 'wide'}
                aria-label="Rộng"
                title="Rộng (1080px)"
                onClick={() => setWidthMode('wide')}
                className={`p-1.5 rounded-lg transition-colors active:scale-95 hover:bg-muted hover:text-foreground ${
                  widthMode === 'wide' ? 'bg-card text-foreground shadow-2xs font-bold' : 'text-muted-foreground'
                }`}
              >
                <PanelRightOpen className="w-4 h-4 stroke-[2.5px]" />
              </button>
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={widthMode === 'fullscreen' ? 'Thu nhỏ' : 'Mở toàn màn hình'}
              title={widthMode === 'fullscreen' ? 'Thu nhỏ' : 'Mở toàn màn hình'}
              className="hidden sm:flex p-1.5 rounded-lg text-muted-foreground transition-colors active:scale-95 hover:bg-muted hover:text-foreground"
            >
              {widthMode === 'fullscreen' ? (
                <Minimize2 className="w-4 h-4 stroke-[2.5px]" />
              ) : (
                <Maximize2 className="w-4 h-4 stroke-[2.5px]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleRequestClose}
              aria-label="Đóng"
              title="Đóng"
              className="p-1.5 sm:p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors active:scale-95 shrink-0"
            >
              <X className="w-5 h-5 stroke-[2.5px]" />
            </button>
          </div>
        </div>

          {/* Module Tabs (Mobile) */}
          {moduleTabSwitcher && !isEditing && (
            <div className="flex sm:hidden items-center justify-center px-3 py-1.5 border-b border-border bg-muted/20 shrink-0">
              <ModuleTabSwitcher
                activeModule={moduleTabSwitcher.activeModule}
                onChangeModule={moduleTabSwitcher.onChangeModule}
              />
            </div>
          )}

          {/* Toast Notice */}
          {pasteToast && (
            <div className="bg-primary text-primary-foreground text-xs px-4 py-2 text-center animate-in fade-in duration-200 font-medium">
              {pasteToast}
            </div>
          )}

          {/* Form Content */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Tiêu đề kiến thức / Bài học
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Tab' && !e.shiftKey) {
                    e.preventDefault();
                    contentTextareaRef.current?.focus();
                  }
                }}
                placeholder={
                  titleFromContent(content)
                    ? `Để trống sẽ dùng: ${titleFromContent(content)}`
                    : 'Để trống sẽ lấy dòng đầu của nội dung. VD: Nguyên lý Dependency Inversion...'
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
              />
            </div>

            {/* Markdown Content Editor (Tiêu đề xong đến Nội dung luôn) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5 text-primary" />
                  <span>Nội dung ghi chép kiến thức (Markdown)</span>
                </label>

                {/* View toggles */}
                <div className="flex items-center rounded-lg border border-border p-0.5 bg-muted/40 text-xs">
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setEditorMode('write')}
                    className={`px-2 py-0.5 rounded font-medium transition-colors ${
                      editorMode === 'write' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Viết
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setEditorMode('preview')}
                    className={`px-2 py-0.5 rounded font-medium transition-colors ${
                      editorMode === 'preview' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Xem trước
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setEditorMode('split')}
                    className={`hidden sm:inline-block px-2 py-0.5 rounded font-medium transition-colors ${
                      editorMode === 'split' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Chia đôi
                  </button>
                </div>
              </div>

              {/* Markdown Editor Controls */}
              {editorMode !== 'preview' && (
                <div className="flex flex-wrap items-center gap-1 p-1 bg-muted/40 border border-border border-b-0 rounded-t-lg text-xs text-muted-foreground">
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setContent((prev) => `${prev}\n### Tiêu đề phụ\n`)}
                    className="px-1.5 py-0.5 hover:bg-background rounded cursor-pointer"
                    title="Tiêu đề H3"
                  >
                    H3
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setContent((prev) => `${prev}**In đậm**`)}
                    className="px-1.5 py-0.5 font-bold hover:bg-background rounded cursor-pointer"
                    title="In đậm"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setContent((prev) => `${prev}*In nghiêng*`)}
                    className="px-1.5 py-0.5 italic hover:bg-background rounded cursor-pointer"
                    title="In nghiêng"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setContent((prev) => `${prev}\n- Mục 1\n- Mục 2\n`)}
                    className="px-1.5 py-0.5 hover:bg-background rounded cursor-pointer"
                    title="Danh sách gạch đầu dòng"
                  >
                    • List
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setContent((prev) => `${prev}\n> [!TIP]\n> Mẹo quan trọng ở đây...\n`)}
                    className="px-1.5 py-0.5 hover:bg-background rounded cursor-pointer"
                    title="Callout Mẹo"
                  >
                    💡 Mẹo
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setContent((prev) => `${prev}\n> [!NOTE]\n> Lưu ý ghi nhớ...\n`)}
                    className="px-1.5 py-0.5 hover:bg-background rounded cursor-pointer"
                    title="Callout Lưu ý"
                  >
                    📌 Lưu ý
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setContent((prev) => prev + '\n```ts\n// Code ví dụ minh họa\nconst example = true;\n```\n')}
                    className="px-1.5 py-0.5 font-mono hover:bg-background rounded cursor-pointer"
                    title="Khối mã code"
                  >
                    {'</>'}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setContent((prev) => `${prev}\n| Khái niệm | Ý nghĩa |\n| --- | --- |\n| Term A | Định nghĩa A |\n`)}
                    className="px-1.5 py-0.5 hover:bg-background rounded cursor-pointer"
                    title="Bảng biểu"
                  >
                    📊 Bảng
                  </button>
                </div>
              )}

              {/* Editor Workspace */}
              <div
                className={`border border-border rounded-b-lg overflow-hidden bg-background ${
                  editorMode === 'write' ? 'rounded-t-none' : editorMode === 'preview' ? 'rounded-t-lg' : ''
                }`}
              >
                {editorMode === 'split' ? (
                  <div className="grid grid-cols-2 divide-x divide-border min-h-[300px]">
                    <textarea
                      ref={contentTextareaRef}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Nhập nội dung markdown tại đây hoặc bấm Ctrl+V để dán ảnh..."
                      rows={14}
                      className="w-full p-3 text-xs sm:text-sm font-mono bg-transparent focus:outline-none resize-none leading-relaxed"
                    />
                    <div className="p-3 overflow-y-auto max-h-[380px] bg-card">
                      <MarkdownRenderer content={content} />
                    </div>
                  </div>
                ) : editorMode === 'preview' ? (
                  <div className="p-4 overflow-y-auto min-h-[300px] max-h-[420px] bg-card">
                    <MarkdownRenderer content={content} />
                  </div>
                ) : (
                  <textarea
                    ref={contentTextareaRef}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Soạn thảo kiến thức với Markdown... Bấm Ctrl + V để dán ảnh lên Catbox!"
                    rows={12}
                    className="w-full p-3 text-xs sm:text-sm font-mono bg-transparent focus:outline-none resize-y leading-relaxed"
                  />
                )}
              </div>
            </div>

            {/* Dates: Entry Date & Next Review Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Ngày ghi nhận kiến thức</label>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-foreground">
                    Ngày cần ôn lại
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsPinned(!isPinned)}
                    title={isPinned ? 'Bỏ ghim' : 'Ghim bài học'}
                    className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${
                      isPinned
                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400 font-semibold'
                        : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    <Pin className={`w-3 h-3 ${isPinned ? 'fill-current' : ''}`} />
                    <span>{isPinned ? 'Đã ghim' : 'Ghim'}</span>
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={nextReviewDate}
                    onChange={(e) => setNextReviewDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground"
                  />
                  {nextReviewDate && (
                    <button
                      type="button"
                      onClick={() => setNextReviewDate('')}
                      className="text-xs text-muted-foreground hover:text-foreground shrink-0 underline"
                    >
                      Xóa
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Tags (Đưa xuống dưới Nội dung) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-primary" />
                  <span>Thẻ từ khóa (Tags)</span>
                </label>
                <span className="text-[11px] text-muted-foreground">
                  Nhập thẻ rồi nhấn Enter hoặc chọn gợi ý bên dưới
                </span>
              </div>

              {/* Tag Input and Current Tags */}
              <div className="min-h-[38px] p-1.5 rounded-lg border border-border bg-background focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary flex flex-wrap items-center gap-1.5">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20"
                  >
                    #{t}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t)}
                      className="hover:text-rose-500 transition-colors ml-0.5"
                    >
                      ×
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder={tags.length === 0 ? "Nhập thẻ rồi nhấn Enter (VD: React, CleanCode, Sales...)" : "Thêm thẻ..."}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none min-w-[140px] px-1 py-0.5"
                />
                {tagInput.trim() && (
                  <button
                    type="button"
                    onClick={() => handleAddTag()}
                    className="px-2.5 py-0.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
                  >
                    + Thêm
                  </button>
                )}
              </div>

              {/* Suggestions from previous learning entries & presets */}
              {filteredSuggestions.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="font-medium flex items-center gap-1">
                      <Tag className="w-3 h-3 text-primary" />
                      Gợi ý thẻ từ bài học trước ({filteredSuggestions.length}):
                    </span>
                    {tagInput.trim() && (
                      <span className="text-[10px] text-primary">
                        Đang lọc theo "{tagInput.trim()}"
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 max-h-24 overflow-y-auto custom-scrollbar p-1.5 rounded-xl bg-muted/30 border border-border/60">
                    {filteredSuggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => handleAddTag(sug)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs bg-background hover:bg-primary/10 text-muted-foreground hover:text-primary border border-border hover:border-primary/40 transition-all cursor-pointer shadow-2xs active:scale-95"
                        title={`Bấm để thêm thẻ "${sug}"`}
                      >
                        <span className="text-primary font-bold text-xs">+</span>
                        <span>{sug}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Cover Image & Image Upload to Catbox */}
            <div className="p-3.5 rounded-xl border border-border bg-card space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-violet-500" />
                  <span>Hình ảnh & Ảnh bìa (Lưu trữ vĩnh viễn trên Catbox)</span>
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Mẹo: Bấm <kbd className="px-1 py-0.5 rounded bg-muted font-mono text-[10px]">Ctrl + V</kbd> ở bất kỳ
                  đâu để dán ảnh trực tiếp!
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Upload Multiple Images Button */}
                <label className="cursor-pointer px-2.5 py-1 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Tải nhiều ảnh (Catbox)</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleMultipleImagesUpload}
                    disabled={isUploading}
                    className="hidden"
                  />
                </label>

                {/* Upload Cover Button */}
                <label className="cursor-pointer px-2.5 py-1 rounded-lg border border-border bg-background hover:bg-muted text-xs font-medium flex items-center gap-1.5 transition-colors">
                  <ImageIcon className="w-3 h-3 text-muted-foreground" />
                  <span>Tải ảnh bìa riêng</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    disabled={isUploading}
                    className="hidden"
                  />
                </label>

                {/* Paste / Enter URL */}
                <button
                  type="button"
                  onClick={() => setShowImageUrlInput(!showImageUrlInput)}
                  className="px-2.5 py-1 rounded-lg border border-border bg-background hover:bg-muted text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  <Link2 className="w-3 h-3 text-muted-foreground" />
                  <span>Chèn link ảnh</span>
                </button>

                {coverUrl && (
                  <button
                    type="button"
                    onClick={() => setCoverUrl('')}
                    className="text-xs text-rose-500 hover:underline"
                  >
                    Bỏ ảnh bìa
                  </button>
                )}
              </div>

              {showImageUrlInput && (
                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    placeholder="Dán đường dẫn ảnh https://..."
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    className="flex-1 px-2.5 py-1 text-xs rounded-lg border border-border bg-background"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-2.5 py-1 rounded-lg bg-primary text-primary-foreground text-xs font-medium"
                  >
                    Chèn
                  </button>
                </div>
              )}

              {/* Uploaded images gallery */}
              {images.length > 0 && (
                <div className="pt-2 border-t border-border/60 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">Đã thêm {images.length} ảnh vào bài học:</span>
                    <span>Bấm ⭐ để làm ảnh bìa hoặc ✕ để gỡ</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {images.map((imgUrl, idx) => {
                      const isCover = coverUrl === imgUrl;
                      return (
                        <div key={idx} className="relative group w-16 h-16 rounded-lg overflow-hidden border border-border bg-muted shrink-0 shadow-2xs">
                          <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                          {isCover && (
                            <span className="absolute bottom-0 inset-x-0 bg-primary/90 text-[9px] text-primary-foreground font-bold text-center py-0.5">
                              Ảnh bìa
                            </span>
                          )}
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                            {!isCover && (
                              <button
                                type="button"
                                onClick={() => setCoverUrl(imgUrl)}
                                title="Đặt làm ảnh bìa"
                                className="p-1 rounded bg-amber-500 text-white hover:bg-amber-600 transition-colors"
                              >
                                <Star className="w-3 h-3 fill-current" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setImages((prev) => prev.filter((_, i) => i !== idx));
                                if (coverUrl === imgUrl) {
                                  setCoverUrl(images.find((_, i) => i !== idx) || '');
                                }
                              }}
                              title="Xóa ảnh này"
                              className="p-1 rounded bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cover preview if set independently */}
              {coverUrl && !images.includes(coverUrl) && (
                <div className="relative mt-2 w-full h-28 rounded-lg overflow-hidden border border-border group">
                  <img src={coverUrl} alt="Cover" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => setCoverUrl('')}
                      className="px-2 py-1 rounded bg-rose-600 text-white text-xs font-medium"
                    >
                      Xóa ảnh bìa
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Unified Information: Ý chính cốt lõi, Chuyên mục, Nguồn link & Các liên kết mở rộng */}
            <div className="p-3.5 rounded-xl border border-border bg-card space-y-3">
              {/* Ý chính cốt lõi / Tóm tắt ngắn */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Ý chính cốt lõi / Tóm tắt ngắn (1-2 câu)
                </label>
                <input
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="VD: Các module cấp cao không nên phụ thuộc vào module cấp thấp, cả hai nên phụ thuộc abstraction."
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              {/* Nguồn link (Loại nguồn + Link URL) */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Loại nguồn */}
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-foreground mb-1">Loại nguồn</label>
                  <select
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value as LearningSourceType)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground focus:outline-none focus:border-primary"
                  >
                    {LEARNING_SOURCE_TYPES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Link nguồn URL */}
                <div className="sm:col-span-8">
                  <label className="block text-xs font-semibold text-foreground mb-1">Link nguồn URL</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={sourceUrl}
                      onChange={(e) => setSourceUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground focus:outline-none focus:border-primary"
                    />
                    {sourceUrl && (
                      <a
                        href={sourceUrl.startsWith('http') ? sourceUrl : `https://${sourceUrl}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground shrink-0"
                        title="Mở link nguồn"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Các liên kết mở rộng khác - Dạng bảng */}
              <div className="pt-2 border-t border-border/60">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Link2 className="w-3.5 h-3.5 text-primary" />
                    <span>Các liên kết mở rộng khác:</span>
                    {links.length > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-primary/10 text-primary text-[11px] font-semibold">
                        {links.length}
                      </span>
                    )}
                  </div>
                </div>

                {/* Table of links */}
                {links.length > 0 && (
                  <div className="border border-border rounded-lg overflow-hidden mb-2">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-muted/50 border-b border-border text-muted-foreground text-[11px] font-semibold">
                          <th className="py-1.5 px-2 text-center w-10">STT</th>
                          <th className="py-1.5 px-3 text-left w-2/5">Tiêu đề liên kết</th>
                          <th className="py-1.5 px-3 text-left">Đường dẫn URL</th>
                          <th className="py-1.5 px-2 text-center w-12">Xóa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60 bg-background">
                        {links.map((lnk, index) => (
                          <tr key={lnk.id} className="hover:bg-muted/30 transition-colors">
                            <td className="py-1.5 px-2 text-center font-medium text-muted-foreground">
                              {index + 1}
                            </td>
                            <td className="py-1.5 px-3 font-medium text-foreground truncate max-w-[200px]" title={lnk.title || lnk.url}>
                              {lnk.title || '(Không có tiêu đề)'}
                            </td>
                            <td className="py-1.5 px-3">
                              <a
                                href={lnk.url.startsWith('http') ? lnk.url : `https://${lnk.url}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-primary hover:underline inline-flex items-center gap-1 max-w-[280px] sm:max-w-[380px] truncate"
                                title={lnk.url}
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate">{lnk.url}</span>
                              </a>
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveLink(lnk.id)}
                                className="p-1 rounded hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600 transition-colors"
                                title="Xóa liên kết"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Input row to add new link */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="Tiêu đề link (VD: Tài liệu tham khảo, Demo...)"
                    value={newLinkTitle}
                    onChange={(e) => setNewLinkTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                    className="sm:w-1/3 px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    placeholder="Đường dẫn URL (https://...)"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleAddLink}
                    className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 flex items-center justify-center gap-1 shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Thêm</span>
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Footer Actions */}
          <div
            className="border-t border-border bg-card/95 backdrop-blur-xs shrink-0 px-4 sm:px-6 py-3 flex items-center justify-end gap-2.5"
            style={{
              paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
            }}
          >
            <button
              type="button"
              onClick={handleRequestClose}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring h-9 px-4 text-xs border border-input bg-background hover:bg-muted text-foreground cursor-pointer active:scale-95"
            >
              Hủy
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring h-9 px-4 text-xs bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 cursor-pointer active:scale-95"
            >
              <Save className="w-3.5 h-3.5 mr-1.5 shrink-0" />
              <span>{isEditing ? 'Lưu thay đổi' : 'Lưu kiến thức'}</span>
            </button>
          </div>
      </div>

      {/* Unsaved changes confirmation dialog */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-150 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">Bạn có thay đổi chưa lưu</h4>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Các thông tin vừa nhập hoặc chỉnh sửa sẽ bị mất nếu bạn đóng cửa sổ này. Bạn có chắc chắn muốn thoát không?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/50">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="px-3.5 py-2 rounded-lg border border-input bg-background hover:bg-muted text-xs font-semibold text-foreground transition-colors cursor-pointer"
              >
                Tiếp tục chỉnh sửa
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Đóng và hủy thay đổi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
