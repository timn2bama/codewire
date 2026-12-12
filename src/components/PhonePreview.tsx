/**
 * Phone-sized captures of the live calculators. The files are self-hosted
 * so the content security policy does not need a new host. Width and height
 * reserve the aspect ratio; the shots sit below the calculator list.
 */

const PHONE_FRAME =
  "overflow-hidden rounded-[1.75rem] border-4 border-slate-600 bg-slate-950";

export function PhonePreview() {
  return (
    <section aria-labelledby="phone-preview-heading" className="mt-8">
      <h2 id="phone-preview-heading" className="text-lg font-bold">
        The same calculators, on your phone
      </h2>
      <p className="mt-1 text-sm text-slate-300">
        A voltage drop run, then three 12 AWG THHN conductors in 1/2 in. EMT.
        Both use the free calculators. No account required.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <figure className="min-w-0">
          <div className={PHONE_FRAME}>
            <video
              className="block h-auto w-full"
              width={390}
              height={844}
              muted
              autoPlay
              loop
              playsInline
              preload="none"
              poster="/marketing/voltage-drop.webp"
              aria-label="Video of the Codewire voltage drop calculator. A 12 AWG copper circuit at 20 amps and 120 volts changes from 6.58 percent drop at 100 feet to 10.54 percent at 160 feet."
            >
              <source src="/marketing/voltage-drop.webm" type="video/webm" />
              <source src="/marketing/voltage-drop.mp4" type="video/mp4" />
            </video>
          </div>
          <figcaption className="mt-2 text-center text-xs text-slate-400">
            Voltage drop, 12 AWG copper
          </figcaption>
        </figure>
        <figure className="min-w-0">
          <div className={PHONE_FRAME}>
            <picture>
              <source srcSet="/marketing/conduit-fill.avif" type="image/avif" />
              <source srcSet="/marketing/conduit-fill.webp" type="image/webp" />
              <img
                src="/marketing/conduit-fill.webp"
                width={480}
                height={1038}
                alt="Screenshot of the Codewire conduit fill calculator. Three 12 AWG THHN conductors in 1/2 inch EMT are at 13.1 percent fill, within the 40 percent limit."
                loading="lazy"
                decoding="async"
                className="block h-auto w-full"
              />
            </picture>
          </div>
          <figcaption className="mt-2 text-center text-xs text-slate-400">
            Conduit fill, 1/2 in. EMT
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
