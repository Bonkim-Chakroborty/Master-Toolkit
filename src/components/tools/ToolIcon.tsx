import {
  Award,
  BarChart3,
  BookOpen,
  Braces,
  Briefcase,
  CalendarCheck,
  CheckSquare,
  ClipboardList,
  Code2,
  Columns3,
  Download,
  FileCode2,
  FileText,
  Gauge,
  Globe,
  GraduationCap,
  IdCard,
  Keyboard,
  LayoutGrid,
  Mail,
  Map,
  Megaphone,
  Play,
  Presentation,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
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
    case 'play':
      return <Play className={className} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'map':
      return <Map className={className} aria-hidden="true" />;
    case 'columns':
      return <Columns3 className={className} aria-hidden="true" />;
    case 'checkSquare':
      return <CheckSquare className={className} aria-hidden="true" />;
    case 'calendarCheck':
      return <CalendarCheck className={className} aria-hidden="true" />;
    case 'clipboardList':
      return <ClipboardList className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'idCard':
      return <IdCard className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'facebook':
      return <Share2 className={className} aria-hidden="true" />;
    case 'fileCode':
      return <FileCode2 className={className} aria-hidden="true" />;
  }
}
