import React from 'react';

const Logo = () => (
    <span className="flex items-center gap-2 sm:gap-2.5">
        <span className="grid h-7 w-7 place-items-center sm:h-8 sm:w-8 rounded-md border border-primary/30 bg-primary/10">
            <span className="h-3 w-3 rotate-45 rounded-[2px] border-2 border-primary" />
        </span>
        <span className="font-heading text-[15px] font-semibold max-[359px]:hidden sm:text-[17px] tracking-wide text-white">
            ROADMAP<span className="text-primary">.GEN</span>
        </span>
    </span>
);

export default Logo;
