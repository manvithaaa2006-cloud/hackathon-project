import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import FeedbackSection from '../components/FeedbackSection.jsx';

export default function Feedback() {
  const { t } = useLanguage();
  const { user, role } = useAuth();
  const mappedRole = role === 'farmer' ? 'farmer' : role === 'employee' ? 'employee' : 'customer';

  return (
    <div className="container-x py-8 lg:py-10 space-y-6">
      <div className="rounded-3xl border border-forest-200 bg-gradient-to-br from-forest-900 via-emerald-800 to-forest-700 p-6 text-white shadow-soft">
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t('feedback.pageTitle')}
        </h1>
        <p className="mt-1 text-sm text-emerald-100/85">
          {t('feedback.pageSub')}
        </p>
      </div>

      <FeedbackSection defaultRole={mappedRole} defaultName={user?.name || ''} />
    </div>
  );
}
