import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { StudentLayout } from "@/components/student/StudentLayout";
import { useI18n } from "@/i18n";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  BookOpen, Search, Download, FileText, CheckCircle2, User, Eye, ArrowRight, ArrowLeft, Bookmark
} from "lucide-react";

interface BookItem {
  id: number;
  title: string;
  titleAr: string | null;
  author: string;
  authorAr: string | null;
  category: string;
  description: string;
  descriptionAr: string | null;
  coverUrl: string | null;
  pdfUrl: string | null;
  pagesCount: number;
  fileSizeMb: number;
  isFree: boolean;
  price: string;
  downloadCount: number;
  country: string;
}

export default function BooksPage() {
  const { lang, isRTL } = useI18n();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const { data: books = [], isLoading } = useQuery<BookItem[]>({
    queryKey: ["public-books"],
    queryFn: async () => {
      const res = await fetch("/api/books");
      if (!res.ok) throw new Error("Erreur de chargement des livres");
      return res.json();
    },
  });

  const categories = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.category) set.add(b.category);
    });
    return Array.from(set);
  }, [books]);

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const mTitle = b.title?.toLowerCase().includes(q) || b.titleAr?.toLowerCase().includes(q);
        const mAuthor = b.author?.toLowerCase().includes(q) || b.authorAr?.toLowerCase().includes(q);
        const mDesc = b.description?.toLowerCase().includes(q) || b.descriptionAr?.toLowerCase().includes(q);
        if (!mTitle && !mAuthor && !mDesc) return false;
      }
      if (selectedCategory !== "all" && b.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [books, search, selectedCategory]);

  const handleDownload = async (book: BookItem) => {
    try {
      await fetch(`/api/books/${book.id}/download`, { method: "POST" });
      queryClient.invalidateQueries({ queryKey: ["public-books"] });
      toast({
        title: { ar: "بدء تحميل الكتاب", fr: "Téléchargement en cours", en: "Downloading book" }[lang],
        description: {
          ar: `تم فتح مستند: ${lang === "ar" && book.titleAr ? book.titleAr : book.title}`,
          fr: `Accès au document : ${book.title}`,
          en: `Accessing document: ${book.title}`,
        }[lang],
      });
      // Simulate/trigger opening pdf in window
      window.open(book.pdfUrl || "#", "_blank");
    } catch {
      toast({
        title: { ar: "تعذر التحميل", fr: "Erreur de téléchargement", en: "Download failed" }[lang],
        variant: "destructive",
      });
    }
  };

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <StudentLayout
      title={{ ar: "الكتب الرقمية والمراجع الأكاديمية", fr: "Livres Numériques & Guides Académiques", en: "Digital Books & Academic Guides" }[lang]}
      subtitle={{
        ar: "مكتبة رقمية غنية بالأطروحات، الكتب المنهجية، والمراجع المهنية للتحميل والقراءة الفورية",
        fr: "Bibliothèque de manuels méthodologiques, thèses et ouvrages professionnels en accès direct",
        en: "Digital library of methodological manuals, theses and professional books for direct reading",
      }[lang]}
    >
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl mb-8 p-6 sm:p-8 border border-[#1b3d2b] shadow-md bg-gradient-to-r from-[#0d2818] via-[#163824] to-[#1d4730] text-white">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-200 text-xs font-semibold mb-3">
            <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
            <span>{{ ar: "مراجع أكاديمية موثقة ومعتمدة", fr: "Ouvrages & Guides de référence", en: "Certified reference materials" }[lang]}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-2" style={{ fontFamily: "Cairo, sans-serif" }}>
            {{
              ar: "المكتبة الرقمية: كتب، أطروحات ومناهج تطبيقية",
              fr: "Bibliothèque Numérique : Manuels, Thèses & Guides Pratiques",
              en: "Digital Library: Textbooks, Theses & Practical Guides",
            }[lang]}
          </h1>

          <p className="text-emerald-100/85 text-xs sm:text-sm leading-relaxed mb-5">
            {{
              ar: "مراجع علمية متخصصة في منهجية البحث، التربية، الإدارة، الإحصاء والذكاء الاصطناعي مهيأة لطلبة الدراسات العليا والمهنيين.",
              fr: "Ouvrages spécialisés en méthodologie de recherche, sciences de l'éducation, management, statistiques et intelligence artificielle.",
              en: "Specialized references in research methodology, educational sciences, management, statistics, and AI.",
            }[lang]}
          </p>

          {/* Search bar */}
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-emerald-200/60 absolute left-3.5 z-10 pointer-events-none" />
            <Input
              type="text"
              placeholder={{
                ar: "ابحث بعنوان الكتاب، المؤلف، أو الكلمات المفتاحية...",
                fr: "Rechercher par titre de livre, auteur ou mot-clé...",
                en: "Search by book title, author, or keyword...",
              }[lang]}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-4 h-11 rounded-xl bg-white/10 border-white/20 text-white placeholder:text-emerald-100/50 text-xs sm:text-sm focus:bg-white/15 focus:border-white/40 transition-all shadow-inner"
              style={{ fontFamily: "Cairo, sans-serif" }}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3.5 text-xs font-semibold text-white/70 hover:text-white"
              >
                {{ ar: "مسح", fr: "Effacer", en: "Clear" }[lang]}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 scrollbar-none">
        <Button
          onClick={() => setSelectedCategory("all")}
          variant={selectedCategory === "all" ? "default" : "outline"}
          size="sm"
          className={`rounded-full px-4 text-xs font-bold shrink-0 transition-all ${
            selectedCategory === "all" ? "bg-neutral-900 text-white hover:bg-neutral-800" : "bg-white text-neutral-700 hover:bg-neutral-100 border-neutral-200"
          }`}
        >
          {{ ar: "جميع الفئات", fr: "Toutes les catégories", en: "All Categories" }[lang]} ({books.length})
        </Button>
        {categories.map((cat) => {
          const count = books.filter((b) => b.category === cat).length;
          return (
            <Button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              variant={selectedCategory === cat ? "default" : "outline"}
              size="sm"
              className={`rounded-full px-4 text-xs font-bold shrink-0 transition-all ${
                selectedCategory === cat ? "bg-neutral-900 text-white hover:bg-neutral-800" : "bg-white text-neutral-700 hover:bg-neutral-100 border-neutral-200"
              }`}
            >
              {cat} ({count})
            </Button>
          );
        })}
      </div>

      {/* Books Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-80 bg-white border border-neutral-200 rounded-2xl animate-pulse p-4" />
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="text-center py-20 bg-white border border-neutral-200 rounded-2xl p-8">
          <BookOpen className="w-14 h-14 text-neutral-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-neutral-800 mb-1" style={{ fontFamily: "Cairo, sans-serif" }}>
            {{ ar: "لم يتم العثور على كتب مطابقة", fr: "Aucun livre trouvé", en: "No books found" }[lang]}
          </h3>
          <p className="text-neutral-500 text-xs mb-5">
            {{ ar: "جرب البحث بكلمات أخرى أو تصفح كل الفئات.", fr: "Essayez de modifier votre recherche ou de réinitialiser les filtres.", en: "Try adjusting search filters." }[lang]}
          </p>
          <Button onClick={() => { setSearch(""); setSelectedCategory("all"); }} variant="outline" size="sm" className="font-bold text-xs">
            {{ ar: "إعادة ضبط", fr: "Réinitialiser", en: "Reset" }[lang]}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBooks.map((book) => {
            const displayTitle = lang === "ar" && book.titleAr ? book.titleAr : book.title;
            const displayAuthor = lang === "ar" && book.authorAr ? book.authorAr : book.author;
            const displayDesc = lang === "ar" && book.descriptionAr ? book.descriptionAr : book.description;

            return (
              <div
                key={book.id}
                className="bg-white border border-neutral-200 hover:border-neutral-400 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Book Cover */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-neutral-100 border-b border-neutral-100">
                    <img
                      src={book.coverUrl || "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&auto=format&fit=crop&q=80"}
                      alt={displayTitle}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60" />

                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/95 text-neutral-900 shadow-xs">
                        {book.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-700 text-white shadow-xs">
                        {{ ar: "مرجع رسمي", fr: "Guide Officiel", en: "Official Guide" }[lang]}
                      </span>
                    </div>

                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-[11px] font-semibold">
                      <span className="flex items-center gap-1 bg-black/50 px-2 py-0.5 rounded backdrop-blur-xs">
                        <FileText className="w-3 h-3 text-emerald-300" />
                        {book.pagesCount} {{ ar: "صفحة", fr: "pages", en: "pages" }[lang]}
                      </span>
                      <span className="bg-black/50 px-2 py-0.5 rounded backdrop-blur-xs text-emerald-300 font-bold">
                        {book.fileSizeMb} MB PDF
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4">
                    <h3
                      className="font-bold text-neutral-900 text-sm leading-snug line-clamp-2 mb-1.5"
                      style={{ fontFamily: "Cairo, sans-serif" }}
                    >
                      {displayTitle}
                    </h3>

                    <div className="flex items-center gap-1.5 text-xs text-neutral-600 mb-2.5 font-medium">
                      <User className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{displayAuthor}</span>
                    </div>

                    <p className="text-neutral-500 text-xs leading-relaxed line-clamp-2 mb-3">
                      {displayDesc}
                    </p>
                  </div>
                </div>

                {/* Footer action */}
                <div className="p-4 pt-0 border-t border-neutral-100 flex items-center justify-between gap-2 mt-auto">
                  <span className="text-[11px] text-neutral-500">
                    {book.downloadCount} {{ ar: "تحميل", fr: "téléchargements", en: "downloads" }[lang]}
                  </span>

                  <Button
                    onClick={() => handleDownload(book)}
                    size="sm"
                    className="bg-[#0c3b2e] hover:bg-[#07241c] text-white font-bold text-xs gap-1.5 h-8.5 rounded-xl shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{{ ar: "تحميل الكتاب", fr: "Télécharger PDF", en: "Download PDF" }[lang]}</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </StudentLayout>
  );
}
