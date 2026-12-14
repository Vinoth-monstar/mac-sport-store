import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
export const Route = createFileRoute("/about")({ component: About });
function About() {
  return (
    <main>
      <section className="about-hero">
        <div className="container">
          <div className="eyebrow light">THE MAC SPORT MINDSET</div>
          <h1>
            EVERYDAY PEOPLE.
            <br />
            <span>EVERYDAY ATHLETES.</span>
          </h1>
          <p>For the first mile. The final rep. And everything in between.</p>
        </div>
      </section>
      <section className="container about-story">
        <img
          src="https://files.monstarx.app/76bx2ro7p5/public/images/training-editorial.webp"
          alt="Athlete preparing for a training session"
        />
        <div>
          <div className="eyebrow">MOVE WITH PURPOSE</div>
          <h2>
            Your sport.
            <br />
            Your everyday.
          </h2>
          <p>
            MAC Sport is a sportswear store in Kumbakonam, Tamil Nadu, India.
            Movement looks different for everyone. A morning walk, a training
            session, a busy day on your feet. MAC Sport brings performance
            essentials into the everyday.
          </p>
          <p>
            Explore tees, trackpants, shorts, sets and accessories. Choose your
            fit, find your rhythm, and make your next move yours.
          </p>
          <Link className="btn btn-blue" to="/shop">
            Explore the collection <ArrowUpRight size={17} />
          </Link>
        </div>
      </section>
    </main>
  );
}
