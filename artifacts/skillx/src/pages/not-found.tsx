import { Fenn, asset } from "@/components/brand";
export default function NotFound() {
  return (
    <main className="grid min-h-[100svh] place-items-center px-5 py-12">
      <div className="sx-card w-full max-w-md p-8 text-center">
        <Fenn pose="curious" className="mx-auto w-40" eager />
        <h1 className="mt-5 text-3xl font-black">A little off the map.</h1>
        <p className="mt-3">We couldn't find this page. Fenn can take you home.</p>
        <a href={asset("")} className="sx-btn mt-6">Back to home</a>
      </div>
    </main>
  );
}
