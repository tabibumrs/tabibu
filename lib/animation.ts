interface AnimateValueParams {
  start: number;
  end: number;
  duration: number;
  update: (value: number) => void;
}

interface AnimateColorGradientParams {
  start: string;
  range?: string[];
  duration?: number;
  update: (color: string) => void;
}

interface AnimateSingleColorChangeParams {
  start: string;
  color: string;
  duration?: number;
  update: (color: string) => void;
}

export const animateValue = ({
  start,
  end,
  duration,
  update,
}: AnimateValueParams): Promise<void> => {
  return new Promise((resolve) => {
    let startTimeStamp: number | null = null;

    const step = (timestamp: number) => {
      if (!startTimeStamp) startTimeStamp = timestamp;
      const progress = Math.min((timestamp - startTimeStamp) / duration, 1);
      const newValue = Math.round(progress * (end - start) + start);

      update(newValue);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };

    requestAnimationFrame(step);
  });
};

export const animateColorGradient = async ({
  start,
  range = [],
  duration = 1000,
  update,
}: AnimateColorGradientParams): Promise<void> => {
  if (range.length === 0) return;

  for (const color of range) {
    const [startR, startG, startB] = extractRGB(start);
    const [targetR, targetG, targetB] = extractRGB(color);

    const currentColor = { R: startR, G: startG, B: startB };

    await Promise.all([
      animateValue({
        start: startR,
        end: targetR,
        duration: duration,
        update: (val) => {
          currentColor.R = val;
          update(
            `rgb(${currentColor.R}, ${currentColor.G}, ${currentColor.B})`,
          );
        },
      }),
      animateValue({
        start: startG,
        end: targetG,
        duration: duration,
        update: (val) => {
          currentColor.G = val;
          update(
            `rgb(${currentColor.R}, ${currentColor.G}, ${currentColor.B})`,
          );
        },
      }),
      animateValue({
        start: startB,
        end: targetB,
        duration: duration,
        update: (val) => {
          currentColor.B = val;
          update(
            `rgb(${currentColor.R}, ${currentColor.G}, ${currentColor.B})`,
          );
        },
      }),
    ]);
    update(`rgb(${currentColor.R}, ${currentColor.G}, ${currentColor.B})`);
    start = `rgb(${currentColor.R}, ${currentColor.G}, ${currentColor.B})`;
  }
};

export const animateSingleColorChange = ({
  start,
  color,
  duration = 1000,
  update,
}: AnimateSingleColorChangeParams): void => {
  const [startR, startG, startB] = extractRGB(start);
  const [targetR, targetG, targetB] = extractRGB(color);
  console.log("start", start);
  console.log("target", color);
  const currentColor = { R: startR, G: startG, B: startB };
  animateValue({
    start: startR,
    end: targetR,
    duration: duration,
    update: (val) => {
      currentColor.R = val;
      update(`rgb(${currentColor.R}, ${currentColor.G}, ${currentColor.B})`);
    },
  });
  animateValue({
    start: startG,
    end: targetG,
    duration: duration,
    update: (val) => {
      currentColor.G = val;
      update(`rgb(${currentColor.R}, ${currentColor.G}, ${currentColor.B})`);
    },
  });
  animateValue({
    start: startB,
    end: targetB,
    duration: duration,
    update: (val) => {
      currentColor.B = val;
      update(`rgb(${currentColor.R}, ${currentColor.G}, ${currentColor.B})`);
    },
  });
};

export const extractRGB = (color: string): [number, number, number] => {
  const match = color.match(/\d+/g);
  if (!match || match.length < 3) return [0, 0, 0];
  return [Number(match[0]), Number(match[1]), Number(match[2])];
};
