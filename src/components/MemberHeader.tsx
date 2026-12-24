import Image from "next/image";

export default function MemberHeader({
  title,
  date,
}: {
  title: string;
  date: string;
}) {
  return (
    <header className="bg-[#212A3E] text-white px-5 pt-6 pb-7 rounded-b-[28px] relative">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-11 h-11 flex items-center justify-center">
          <Image
            src="/images/logo.png"
            alt="Pneumalife"
            width={44}
            height={44}
            className="w-full h-full object-contain"
          />
        </div>
        <span className="text-xl font-medium tracking-wide">Pneumalife_Global</span>
      </div>
      <h1 className="text-3xl font-bold leading-tight">{title}</h1>
      <p className="text-[#C49A45] text-sm mt-1">{date}</p>
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#C49A45]" />
    </header>
  );
}