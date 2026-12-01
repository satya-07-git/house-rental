export function AmbientBackdrop({ motion }: { motion: boolean }) {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,#16323e,transparent_70%)]"
      aria-hidden="true"
    >
      <div
        className={`absolute -left-40 top-[-180px] h-[850px] w-[850px] rounded-full bg-[radial-gradient(ellipse,#23bfa44d,transparent_65%)] blur-[70px] ${
          motion ? 'motion-safe:animate-[aurora-drift_24s_ease-in-out_infinite_alternate]' : ''
        }`}
      />
      <div
        className={`absolute right-[-240px] top-[150px] h-[850px] w-[950px] rounded-full bg-[radial-gradient(ellipse,#5865d950,transparent_65%)] blur-[80px] ${
          motion
            ? 'motion-safe:animate-[aurora-drift_30s_ease-in-out_-12s_infinite_alternate-reverse]'
            : ''
        }`}
      />
      <div
        className={`absolute bottom-[-350px] left-[15%] h-[750px] w-[850px] rounded-full bg-[radial-gradient(ellipse,#148d9550,transparent_65%)] blur-[90px] ${
          motion ? 'motion-safe:animate-[aurora-drift_28s_ease-in-out_-6s_infinite_alternate]' : ''
        }`}
      />
      <div
        className={`absolute -left-[15%] top-[-450px] h-[900px] w-[130%] -rotate-[22deg] rounded-[50%] border-[35px] border-teal-100/[0.07] blur-2xl ${
          motion ? 'motion-safe:animate-[ribbon-float_22s_ease-in-out_infinite_alternate]' : ''
        }`}
      />
      <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20viewBox=%220%200%20180%20180%22%20xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter%20id=%22n%22%3E%3CfeTurbulence%20type=%22fractalNoise%22%20baseFrequency=%22.85%22%20numOctaves=%223%22%20stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Cpath%20fill=%22%23ffffff%22%20opacity=%22.025%22%20filter=%22url(%23n)%22%20d=%22M0%200h180v180H0z%22/%3E%3C/svg%3E')]" />
    </div>
  );
}
