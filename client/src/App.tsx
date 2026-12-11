import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TrackingScripts } from "@/components/TrackingScripts";
import NotFound from "@/pages/NotFound";
import { Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import ProfileEdit from "./pages/ProfileEdit";
import PublicProfile from "./pages/PublicProfile";
import Missions from "./pages/Missions";
import Achievements from "./pages/Achievements";
import GrowthProgress from "./pages/GrowthProgress";
import Courses from "./pages/Courses";
import Shop from "./pages/Shop";
import Community from "./pages/Community";
import Analytics from "./pages/Analytics";
import Checkout from "./pages/Checkout";
import Orders from "./pages/Orders";
import Register from "./pages/Register";
import Login from "./pages/Login";
import TermsOfService from "./pages/TermsOfService";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import AffiliateTerms from "./pages/AffiliateTerms";
import LgpdConsent from "./pages/LgpdConsent";
import FirstStep from "./pages/FirstStep";
import FirstStepLesson from "./pages/FirstStepLesson";
import DeepDive from "./pages/DeepDive";
import DeepDiveLesson from "./pages/DeepDiveLesson";
import Announcements from "./pages/Announcements";
import Trainings from "./pages/Trainings";
import InPersonEvents from "./pages/InPersonEvents";
import TrendingVideos from "./pages/TrendingVideos";
import TrendingProducts from "./pages/TrendingProducts";
import Punishments from "./pages/Punishments";
import PunishmentGuide from "./pages/PunishmentGuide";
import OpenGroup from "./pages/OpenGroup";
import Campaigns from "./pages/Campaigns";
import CampaignDetail from "./pages/CampaignDetail";
import AdminHub from "./pages/AdminHub";
import Brands from "./pages/Brands";
import BrandDetail from "./pages/BrandDetail";
import ProductDetail from "./pages/ProductDetail";
import Learn from "./pages/Learn";
import AffiliatePoints from "./pages/AffiliatePoints";
import AffiliateLives from "./pages/AffiliateLives";
import AffiliateMaterials from "./pages/AffiliateMaterials";
import AffiliateContents from "./pages/AffiliateContents";
import AffiliateProducts from "./pages/AffiliateProducts";
import AffiliateLinks from "./pages/AffiliateLinks";
import Storefront from "./pages/Storefront";
import OfferLanding from "./pages/OfferLanding";
import OfferReturn from "./pages/OfferReturn";
import OwnCheckout from "./pages/OwnCheckout";
import OwnCheckoutReturn from "./pages/OwnCheckoutReturn";
import LandingGateway from "./pages/LandingGateway";
import PublicLayout from "./components/PublicLayout";
import DashboardLayout from "./components/DashboardLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

function Protected({ children }: { children: ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}

/** Páginas públicas de marcas: usam o layout do app se houver sessão, senão um layout público. */
function MaybeProtected({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <DashboardLayout>{children}</DashboardLayout> : <PublicLayout>{children}</PublicLayout>;
}

function withMaybeProtected(Page: () => React.JSX.Element) {
  return function MaybeProtectedPage() {
    return (
      <MaybeProtected>
        <Page />
      </MaybeProtected>
    );
  };
}

function withProtected(Page: () => React.JSX.Element) {
  return function ProtectedPage() {
    return (
      <Protected>
        <Page />
      </Protected>
    );
  };
}

const DashboardPage = withProtected(Dashboard);
const ProfileEditPage = withProtected(ProfileEdit);
const PublicProfilePage = withProtected(PublicProfile);
const MissionsPage = withProtected(Missions);
const AchievementsPage = withProtected(Achievements);
const GrowthProgressPage = withProtected(GrowthProgress);
const CoursesPage = withProtected(Courses);
const ShopPage = withProtected(Shop);
const CommunityPage = withProtected(Community);
const AnalyticsPage = withProtected(Analytics);
const CheckoutPage = withProtected(Checkout);
const OrdersPage = withProtected(Orders);
const FirstStepPage = withProtected(FirstStep);
const FirstStepLessonPage = withProtected(FirstStepLesson);
const DeepDivePage = withProtected(DeepDive);
const DeepDiveLessonPage = withProtected(DeepDiveLesson);
const AnnouncementsPage = withProtected(Announcements);
const TrainingsPage = withProtected(Trainings);
const InPersonEventsPage = withProtected(InPersonEvents);
const TrendingVideosPage = withProtected(TrendingVideos);
const TrendingProductsPage = withProtected(TrendingProducts);
const PunishmentsPage = withProtected(Punishments);
const PunishmentGuidePage = withProtected(PunishmentGuide);
const OpenGroupPage = withProtected(OpenGroup);
const CampaignsPage = withProtected(Campaigns);
const CampaignDetailPage = withProtected(CampaignDetail);
const AdminHubPage = withProtected(AdminHub);
const LearnPage = withProtected(Learn);
const AffiliatePointsPage = withProtected(AffiliatePoints);
const AffiliateLivesPage = withProtected(AffiliateLives);
const AffiliateMaterialsPage = withProtected(AffiliateMaterials);
const AffiliateContentsPage = withProtected(AffiliateContents);
const AffiliateProductsPage = withProtected(AffiliateProducts);
const AffiliateLinksPage = withProtected(AffiliateLinks);
const BrandsPage = withMaybeProtected(Brands);
const BrandDetailPage = withMaybeProtected(BrandDetail);
const ProductDetailPage = withMaybeProtected(ProductDetail);

function Router() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/login"} component={Login} />
      <Route path={"/cadastro"} component={Register} />
      <Route path={"/termos"} component={TermsOfService} />
      <Route path={"/afiliacao"} component={AffiliateTerms} />
      <Route path={"/lgpd"} component={LgpdConsent} />
      <Route path={"/privacidade"} component={PrivacyPolicy} />
      <Route path={"/dashboard"} component={DashboardPage} />
      <Route path={"/afiliado/desafios"}>{() => <Redirect to="/growth/missions" />}</Route>
      <Route path={"/afiliado/pontos"} component={AffiliatePointsPage} />
      <Route path={"/afiliado/lives"} component={AffiliateLivesPage} />
      <Route path={"/afiliado/materiais"} component={AffiliateMaterialsPage} />
      <Route path={"/afiliado/conteudos"} component={AffiliateContentsPage} />
      <Route path={"/afiliado/produtos"} component={AffiliateProductsPage} />
      <Route path={"/afiliado/cupom"} component={AffiliateLinksPage} />
      <Route path={"/loja"} component={Storefront} />
      <Route path={"/oferta/retorno"} component={OfferReturn} />
      <Route path={"/compra/retorno"} component={OwnCheckoutReturn} />
      <Route path={"/comprar/:brandSlug/:productSlug"} component={OwnCheckout} />
      <Route path={"/oferta/:brandSlug/:productSlug"} component={LandingGateway} />
      <Route path={"/oferta/:brandSlug/:productSlug"} component={OfferLanding} />
      <Route path={"/profile/edit"} component={ProfileEditPage} />
      <Route path={"/profile/:username"} component={PublicProfilePage} />
      <Route path={"/growth/missions"} component={MissionsPage} />
      <Route path={"/growth/achievements"} component={AchievementsPage} />
      <Route path={"/growth/progress"} component={GrowthProgressPage} />
      <Route path={"/courses/browse"} component={CoursesPage} />
      <Route path={"/shop/browse"} component={ShopPage} />
      <Route path={"/community/feed"} component={CommunityPage} />
      <Route path={"/analytics/overview"} component={AnalyticsPage} />
      <Route path={"/admin"} component={AdminHubPage} />
      <Route path={"/painel-vendas"}>{() => <Redirect to="/admin" />}</Route>
      <Route path={"/checkout"} component={CheckoutPage} />
      <Route path={"/campanhas/:slug"} component={CampaignDetailPage} />
      <Route path={"/campanhas"} component={CampaignsPage} />
      <Route path={"/start/campanhas"} component={CampaignsPage} />
      <Route path={"/aprender"} component={LearnPage} />
      <Route path={"/marcas/:slug/:productSlug"} component={ProductDetailPage} />
      <Route path={"/marcas/:slug"} component={BrandDetailPage} />
      <Route path={"/marcas"} component={BrandsPage} />
      <Route path={"/start/grupo-aberto"} component={OpenGroupPage} />
      <Route path={"/acessos/punicoes/guia"} component={PunishmentGuidePage} />
      <Route path={"/acessos/punicoes"} component={PunishmentsPage} />
      <Route path={"/acessos/eventos"} component={InPersonEventsPage} />
      <Route path={"/acessos/videos"} component={TrendingVideosPage} />
      <Route path={"/acessos/produtos"} component={TrendingProductsPage} />
      <Route path={"/acessos/treinamentos"} component={TrainingsPage} />
      <Route path={"/acessos/avisos"} component={AnnouncementsPage} />
      <Route path={"/vender/aprofunde/:slug"} component={DeepDiveLessonPage} />
      <Route path={"/vender/aprofunde"} component={DeepDivePage} />
      <Route path={"/vender/primeiro-passo/:slug"} component={FirstStepLessonPage} />
      <Route path={"/vender/primeiro-passo"} component={FirstStepPage} />
      <Route path={"/orders"} component={OrdersPage} />
      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <TrackingScripts />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
