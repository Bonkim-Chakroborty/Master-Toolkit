import {
  BarChart3,
  BookOpen,
  Braces,
  Code2,
  Download,
  FileText,
  Gauge,
  Globe,
  GraduationCap,
  Keyboard,
  LayoutGrid,
  Mail,
  Megaphone,
  Presentation,
  Search,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { ToolDescriptor } from '../../types/tools';

export function ToolIcon({
  iconKey,
  className = 'w-4 h-4',
}: {
  iconKey: ToolDescriptor['iconKey'];
  className?: string;
}) {
  switch (iconKey) {
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'braces':
      return <Braces className={className} aria-hidden="true" />;
    case 'layout':
      return <LayoutGrid className={className} aria-hidden="true" />;
    case 'gauge':
      return <Gauge className={className} aria-hidden="true" />;
    case 'trending':
      return <TrendingUp className={className} aria-hidden="true" />;
    case 'search':
      return <Search className={className} aria-hidden="true" />;
    case 'megaphone':
      return <Megaphone className={className} aria-hidden="true" />;
    case 'mail':
      return <Mail className={className} aria-hidden="true" />;
    case 'barChart':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'keyboard':
      return <Keyboard className={className} aria-hidden="true" />;
    case 'fileText':
      return <FileText className={className} aria-hidden="true" />;
    case 'presentation':
      return <Presentation className={className} aria-hidden="true" />;
    case 'bookOpen':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'graduationCap':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'shoppingBag':
      return <ShoppingBag className={className} aria-hidden="true" />;
    case 'download':
      return <Download className={className} aria-hidden="true" />;
  }
}
