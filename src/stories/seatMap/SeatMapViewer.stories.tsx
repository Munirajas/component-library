import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { createSampleMap, formatPrice, getCurrency, SeatMapViewer } from "@/components/seatMap";
import type { SeatMapViewerProps } from "@/components/seatMap";

const meta: Meta<typeof SeatMapViewer> = {
  title: "Components/SeatMapViewer",
  component: SeatMapViewer,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Read-only seat picker for the booking side: pan and zoom, floor tabs, a legend with categories and prices, hover tooltips with the view from the seats, and selected / unavailable states. Selection is controlled by the parent through selectedSeatIds and onSeatClick.",
      },
    },
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof meta>;

const sampleMap = createSampleMap();
const booked = ["101-C-5", "101-C-6", "101-C-7", "T2-3"];

function Picker(props: SeatMapViewerProps) {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <SeatMapViewer
      {...props}
      selectedSeatIds={picked}
      onSeatClick={(seat) =>
        setPicked((p) => (p.includes(seat.id) ? p.filter((id) => id !== seat.id) : [...p, seat.id]))
      }
    />
  );
}

export const Default: Story = {
  render: (args) => <Picker {...args} />,
  args: {
    map: sampleMap,
    height: 600,
    unavailableSeatIds: booked,
  },
};

export const BestOrderOnSeats: Story = {
  render: (args) => <Picker {...args} />,
  args: {
    map: sampleMap,
    height: 600,
    showBestOrder: true,
  },
};

export const WithoutChrome: Story = {
  render: (args) => <Picker {...args} />,
  args: {
    map: sampleMap,
    height: 600,
    legend: false,
    zoomControls: false,
    floorTabs: false,
    tooltip: false,
    showLabels: false,
  },
};

export const CustomTooltip: Story = {
  render: (args) => <Picker {...args} />,
  args: {
    map: sampleMap,
    height: 600,
    renderTooltip: (seat) => {
      const category = sampleMap.categories.find((c) => c.id === seat.categoryId);
      const price = category?.prices.find((p) => p.amount != null);
      return (
        <div>
          <b>{seat.id}</b>
          {category && (
            <div>
              {category.label}
              {price ? ` · ${formatPrice(price.amount, getCurrency(sampleMap))}` : ""}
            </div>
          )}
        </div>
      );
    },
  },
};

export const Translated: Story = {
  render: (args) => <Picker {...args} />,
  args: {
    map: sampleMap,
    height: 600,
    unavailableSeatIds: booked,
    text: {
      floor: "Etage",
      section: "Bereich",
      row: "Reihe",
      seat: "Platz",
      bestSeat: "Platz #{rank} von {total}",
      accessible: "♿ Rollstuhlgerecht",
      unavailable: "Nicht verfügbar",
      viewFromSection: "Blick von diesem Bereich",
      showLegend: "Preise & Legende",
      hideLegend: "Legende ausblenden",
      legendUnavailable: "Belegt",
      picked: "gewählt",
    },
  },
};

export const Themed: Story = {
  render: (args) => <Picker {...args} />,
  args: {
    map: sampleMap,
    height: 600,
    fontFamily: "Georgia, serif",
    defaultLegendOpen: false,
    zoom: { minScale: 0.3, maxScale: 4, wheel: "pan" },
    theme: {
      accent: "#0f766e",
      accentHover: "#115e59",
      border: "#99f6e4",
      canvas: "#f0fdfa",
      radius: "999px",
    },
  },
};
