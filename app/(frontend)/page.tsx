import Hero from "@/components/Hero";
import { ReviewBlock, RacingBlock } from "@/components/Blocks";
import Sidebar from "@/components/Sidebar";
import Feed from "@/components/Feed";
import NewsBlock from "@/components/NewsBlock";
import VideosBlock from "@/components/VideosBlock";
import { posts, newsTabs, latestTesla } from "@/data/posts";
import { heroPosts, bigPost, trioPosts, featSlides, trendingPosts, videoLead, reviewLead, reviewFiller, reviewTabs, racingLead, racingTabs, racingTabNames, feedLead, feedPage2, feedPage3, feedPage4, feedPage5, popularLead } from "@/data/home";
import Link from "next/link";
import FeatureSlider from "@/components/FeatureSlider";
import { bg } from "@/components/bg";
import StickyAside from "@/components/StickyAside";
import AdSlot from "@/components/AdSlot";
import { getCmsPosts } from "@/lib/cms";
import type { Post } from "@/data/posts";
import { parentOf } from "@/lib/categories";

// Always read the latest posts from the database, so a post published in the CMS shows up straight away.
export const dynamic = "force-dynamic";

// CMS posts first, then the demo content; same story never twice
const merge = (cms: Post[], rest: Post[], n?: number) => {
  const seen = new Set<string>();
  const all = [...cms, ...rest].filter((x) => !seen.has(x.slug) && !!seen.add(x.slug));
  return n ? all.slice(0, n) : all;
};

// The homepage keeps the template layout. Only posts ticked "Show on homepage" (featured) take the top slot of a block;
// the oldest story of that block rolls off, so every block keeps exactly the same number of items as the template.
const addFront = (cms: Post[], rest: Post[]) => {
  const have = new Set(rest.map((x) => x.slug));
  return [...cms.filter((x) => !have.has(x.slug)), ...rest].slice(0, rest.length);
};

export default async function Home() {
  const cms = await getCmsPosts();
  // Only posts ticked "Featured" in the CMS take a slot in the designed hero slider and Trending list,
  // so the original demo layout stays exactly as designed unless an editor chooses otherwise.
  const featured = cms.filter((x) => x.featured);
  const allP = merge(featured, posts);
  const hero = merge(featured, heroPosts, 4) as typeof heroPosts;
  const newsL = addFront(featured.slice(0, 2), latestTesla);
  const feedL = addFront(featured.slice(0, 3), feedLead);
  const tabs = Object.fromEntries(
    Object.entries(newsTabs).map(([k, v]) => [k, addFront(featured.filter((x) => parentOf(x.cat)?.name === k).slice(0, 2), v)])
  );
  const feat = bigPost;
  const trio = trioPosts;
  const trending = merge(featured.slice(0, 2), trendingPosts, 5);
  return (
    <>
      <h1 style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>Fastest Tesla - news, reviews and racing</h1>
      <div className="wrap"><AdSlot id="top-leaderboard" variant="wide" src="/images/ad-magwp-wide.jpg" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" /></div>
      <Hero posts={hero} />
      <div className="wrap main m1">
        <AdSlot id="left-skyscraper" variant="side" src="/images/ad-mag2car.jpg" alt="Mag2Car - Find your car today! Get the best price now!" />
        <div className="mcol">
          <article className="big" style={bg(feat)}>
            <div className="big-copy">
              <span className="htag">{feat.cat}</span>
              <div className="hmeta">By <b>{feat.author}</b> - {feat.date}</div>
              <h2><Link href={`/post/${feat.slug}`}>{feat.title}</Link></h2>
            </div>
          </article>
          <div className="trio">
            {trio.map((p) => (
              <article key={p.slug}>
                <Link href={`/post/${p.slug}`} className="thumb" style={bg(p)} aria-label={p.title} />
                <small><b>{p.cat}</b> - {p.date}</small>
                <h4 aria-level={3}><Link href={`/post/${p.slug}`}>{p.title}</Link></h4>
              </article>
            ))}
          </div>
          <AdSlot id="home-native-1" variant="native" src="/images/ads/sample-native.png" alt="Sponsored" />
          <AdSlot id="between-sections-banner" variant="wide" src="/images/ads/sample-728x90.png" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" />
          <NewsBlock id="news" title="Latest News" posts={allP} lead={newsL} tabData={tabs} />
          <AdSlot id="home-native-2" variant="native" src="/images/ads/sample-native.png" alt="Sponsored" />
        </div>
        <StickyAside label="Featured and trending">
          <FeatureSlider posts={featSlides} />
          <AdSlot id="home-native-3" variant="native" src="/images/ads/sample-native.png" alt="Sponsored" className="ad-aside" />
          <div className="trend">
            <h3><span>Trending</span></h3>
            <ol>
              {trending.map((p, k) => (
                <li key={p.slug}>
                  <span className="num">{k + 1}</span>
                  <div><small><b>{p.cat}</b> - {p.date}</small><Link href={`/post/${p.slug}`}>{p.title}</Link></div>
                </li>
              ))}
            </ol>
          </div>
        </StickyAside>
      </div>
      <VideosBlock posts={allP} lead={videoLead} />
      <div className="wrap"><AdSlot id="home-native-x" variant="native" src="/images/ads/sample-native.png" alt="Sponsored" /></div>
      <div className="wrap main m2">
        <div className="mcol">
          <ReviewBlock title="Review" posts={reviewLead} tabs={reviewTabs} filler={reviewFiller}
            ad={<AdSlot id="section-g-overlay" variant="box" className="ad-review" src="/images/ads/sample-380x480.png" alt="Sponsored" />} />
          <AdSlot id="between-review-racing" variant="wide" src="/images/ad-magwp-wide.jpg" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" />
          <RacingBlock posts={racingLead} tabs={racingTabNames} tabData={racingTabs} />
          <AdSlot id="home-native-4" variant="native" src="/images/ads/sample-native.png" alt="Sponsored" />
          <Feed posts={posts} lead={feedL} page2={feedPage2} page3={feedPage3} page4={feedPage4} page5={feedPage5} />
          <AdSlot id="home-native-5" variant="native" src="/images/ads/sample-native.png" alt="Sponsored" />
        </div>
        <StickyAside label="Popular posts">
          <AdSlot id="sidebar-sticky" variant="box" className="ad-aside" src="/images/ads/sample-300x600.png" alt="News & Magazine WordPress theme" />
          <Sidebar posts={popularLead} />
        </StickyAside>
      </div>
      <AdSlot id="sticky-footer" variant="sticky" src="/images/ad-magwp-wide.jpg" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" />
    </>
  );
}
