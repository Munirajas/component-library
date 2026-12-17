import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import {
  createEmptyMap,
  createSampleMap,
  SeatMapBuilder,
  SeatMapViewer,
} from "@/components/seatMap";
import type { SeatMap, SeatMapExport } from "@/components/seatMap";

const meta: Meta<typeof SeatMapBuilder> = {
  title: "Components/SeatMapBuilder",
  component: SeatMapBuilder,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Seat map designer: rows, sections, tables and custom-shaped sections with per-seat editing, categories with prices, seat types, floors, best-seat ranking, undo/redo, autosave and JSON / SVG export. The builder is uncontrolled: pass a starting map and listen to onChange, which receives the map and the export document after every committed change. Toolbar tools, actions, panel sections, limits and the editor chrome are all configurable through props.",
      },
    },
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof meta>;

const logChange = (map: SeatMap, doc: SeatMapExport) =>
  console.log(`${map.name}: ${doc.seats.length} seats`);

export const Default: Story = {
  args: {
    defaultValue: createSampleMap(),
    height: 720,
    onChange: logChange,
  },
};

export const EmptyMap: Story = {
  args: {
    defaultValue: createEmptyMap("New venue"),
    height: 720,
  },
};

export const WithSaveButton: Story = {
  args: {
    defaultValue: createSampleMap(),
    height: 720,
    saveLabel: "Save layout",
    onSave: (map, doc) => alert(`${map.name}: ${doc.seats.length} seats ready to save`),
  },
};

export const WithAutosave: Story = {
  args: {
    defaultValue: createSampleMap(),
    height: 720,
    autosaveKey: "storybook:seat-map",
    autosaveDelay: 1000,
  },
};

export const SeatingToolsOnly: Story = {
  args: {
    defaultValue: createSampleMap(),
    height: 720,
    tools: ["select", "hand", "row", "section", "table", "polygon", "bestSeat"],
    actions: ["exportJson", "preview"],
    panelSections: ["details", "categories", "seatTypes", "bestSeats", "totals"],
    showFloors: false,
  },
};

export const CanvasOnly: Story = {
  args: {
    defaultValue: createSampleMap(),
    height: 560,
    showPanel: false,
    showStatusBar: false,
    showFloors: false,
    showGrid: false,
    snapToGrid: false,
    highlightBestSeats: false,
  },
};

export const Limits: Story = {
  args: {
    defaultValue: createEmptyMap("Small room"),
    height: 720,
    maxSeats: 60,
    maxFloors: 2,
    historyLimit: 20,
    zoom: { minScale: 0.5, maxScale: 3, wheel: "zoom" },
  },
};

export const Themed: Story = {
  args: {
    defaultValue: createSampleMap(),
    height: 720,
    fontFamily: "Georgia, serif",
    theme: {
      accent: "#7c3aed",
      accentHover: "#6d28d9",
      accentSoft: "#f3e8ff",
      focusBorder: "#c4b5fd",
      focusRing: "0 0 0 0.25rem rgb(124 58 237 / 0.25)",
      canvas: "#faf5ff",
      radius: "2px",
      radiusLg: "4px",
    },
  },
};

export const BuilderAndViewer: Story = {
  render: (args) => {
    const [map, setMap] = useState<SeatMap>(() => args.defaultValue ?? createSampleMap());
    const [picked, setPicked] = useState<string[]>([]);
    return (
      <div style={{ display: "grid", gap: 16 }}>
        <SeatMapBuilder {...args} defaultValue={map} onChange={setMap} />
        <SeatMapViewer
          map={map}
          height={420}
          selectedSeatIds={picked}
          onSeatClick={(seat) =>
            setPicked((p) => (p.includes(seat.id) ? p.filter((id) => id !== seat.id) : [...p, seat.id]))
          }
        />
      </div>
    );
  },
  args: {
    defaultValue: createSampleMap(),
    height: 600,
  },
};
