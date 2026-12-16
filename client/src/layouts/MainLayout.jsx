import FloatingAiWidget from '../components/ai/FloatingAiWidget';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';

export default function MainLayout({ children }) {
  return (
    <div className="min-vh-100 d-flex flex-column">
      <Navbar />
      <main className="flex-grow-1">{children}</main>
      <Footer />
      <FloatingAiWidget />
    </div>
  );
}
