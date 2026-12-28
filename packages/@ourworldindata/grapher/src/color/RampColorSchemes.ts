import {
    ColorSchemeName,
    RampColorSchemeInterface,
} from "@ourworldindata/types"

/**
 * Color schemes that are gradients. We only store the key colors that define
 * their shape, and interpolate the rest, see ColorRamp.ts.
 *
 * The names, and most of the key colors, come from ColorBrewer
 * (https://colorbrewer2.org) and matplotlib. We have picked as few of the
 * original colors as possible while staying visually close to the originals.
 */
export const RampColorSchemes: RampColorSchemeInterface[] = [
    // Sequential
    {
        name: ColorSchemeName.YlGn,
        displayName: "Yellow-Green shades",
        ramp: {
            type: "sequential",
            keyColors: ["#ffffe5", "#f7fcb9", "#41ab5d", "#004529"],
        },
    },
    {
        name: ColorSchemeName.YlGnBu,
        displayName: "Yellow-Green-Blue shades",
        ramp: {
            type: "sequential",
            keyColors: ["#ffffd9", "#edf8b1", "#41b6c4", "#253494", "#081d58"],
        },
    },
    {
        name: ColorSchemeName.GnBu,
        displayName: "Green-Blue shades",
        ramp: {
            type: "sequential",
            keyColors: ["#f7fcf0", "#a8ddb5", "#4eb3d3", "#084081"],
        },
    },
    {
        name: ColorSchemeName.BuGn,
        displayName: "Blue-Green shades",
        ramp: {
            type: "sequential",
            keyColors: ["#f7fcfd", "#99d8c9", "#238b45", "#00441b"],
        },
    },
    {
        name: ColorSchemeName.PuBuGn,
        displayName: "Purple-Blue-Green shades",
        ramp: {
            type: "sequential",
            keyColors: ["#fff7fb", "#a6bddb", "#3690c0", "#016c59", "#014636"],
        },
    },
    {
        name: ColorSchemeName.BuPu,
        displayName: "Blue-Purple shades",
        ramp: {
            type: "sequential",
            keyColors: ["#f7fcfd", "#9ebcda", "#88419d", "#810f7c", "#4d004b"],
        },
    },
    {
        name: ColorSchemeName.RdPu,
        displayName: "Red-Purple shades",
        ramp: {
            type: "sequential",
            keyColors: ["#fff7f3", "#fcc5c0", "#dd3497", "#49006a"],
        },
    },
    {
        name: ColorSchemeName.PuRd,
        displayName: "Purple-Red shades",
        ramp: {
            type: "sequential",
            keyColors: ["#f7f4f9", "#c994c7", "#e7298a", "#ce1256", "#67001f"],
        },
    },
    {
        name: ColorSchemeName.OrRd,
        displayName: "Orange-Red shades",
        ramp: {
            type: "sequential",
            keyColors: ["#fff7ec", "#fdbb84", "#d7301f", "#7f0000"],
        },
    },
    {
        name: ColorSchemeName.YlOrRd,
        displayName: "Yellow-Orange-Red shades",
        ramp: {
            type: "sequential",
            keyColors: ["#ffffcc", "#fed976", "#e31a1c", "#800026"],
        },
    },
    {
        name: ColorSchemeName.YlOrBr,
        displayName: "Yellow-Orange-Brown shades",
        ramp: {
            type: "sequential",
            keyColors: ["#ffffe5", "#fec44f", "#ec7014", "#662506"],
        },
    },
    {
        name: ColorSchemeName.Purples,
        displayName: "Purple shades",
        ramp: {
            type: "sequential",
            keyColors: ["#fcfbfd", "#dadaeb", "#3f007d"],
        },
    },
    {
        name: ColorSchemeName.Blues,
        displayName: "Blue shades",
        ramp: {
            type: "sequential",
            keyColors: ["#f7fbff", "#9ecae1", "#2171b5", "#08306b"],
        },
    },
    {
        name: ColorSchemeName.Greens,
        displayName: "Green shades",
        ramp: {
            type: "sequential",
            keyColors: ["#f7fcf5", "#41ab5d", "#00441b"],
        },
    },
    {
        name: ColorSchemeName.Oranges,
        displayName: "Orange shades",
        ramp: {
            type: "sequential",
            keyColors: ["#fff5eb", "#fdae6b", "#d94801", "#7f2704"],
        },
    },
    {
        name: ColorSchemeName.Reds,
        displayName: "Red shades",
        ramp: {
            type: "sequential",
            keyColors: ["#fff5f0", "#fcbba1", "#ef3b2c", "#67000d"],
        },
    },
    {
        name: ColorSchemeName.Greys,
        displayName: "Grey shades",
        ramp: { type: "sequential", keyColors: ["#fcfcfc", "#1c1c1c"] },
    },
    {
        name: ColorSchemeName.PuBu,
        displayName: "Purple-Blue shades",
        ramp: {
            type: "sequential",
            keyColors: ["#fff7fb", "#a6bddb", "#0570b0", "#023858"],
        },
    },
    // Diverging
    {
        name: ColorSchemeName.PuOr,
        displayName: "Purple-Orange",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#7f3b08", "#b35806", "#e08214"],
            neutralColor: "#f7f7f7",
            highKeyColors: ["#8073ac", "#542788", "#2d004b"],
        },
    },
    {
        name: ColorSchemeName.BrBG,
        displayName: "Brown-Blue-Green",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#543005", "#bf812d", "#f6e8c3"],
            neutralColor: "#f5f5f5",
            highKeyColors: ["#35978f", "#003c30"],
        },
    },
    {
        name: ColorSchemeName.PRGn,
        displayName: "Purple-Red-Green",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#40004b", "#762a83", "#9970ab"],
            neutralColor: "#f7f7f7",
            highKeyColors: ["#5aae61", "#00441b"],
        },
    },
    {
        name: ColorSchemeName.PiYG,
        displayName: "Magenta-Yellow-Green",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#8e0152", "#c51b7d", "#de77ae"],
            neutralColor: "#f7f7f7",
            highKeyColors: ["#7fbc41", "#276419"],
        },
    },
    {
        name: ColorSchemeName.RdBu,
        displayName: "Red-Blue",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#67001f", "#b2182b", "#f4a582"],
            neutralColor: "#f7f7f7",
            highKeyColors: ["#4393c3", "#2166ac", "#053061"],
        },
    },
    {
        name: ColorSchemeName.RdGy,
        displayName: "Red-Grey",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#67001f", "#b2182b", "#f4a582"],
            neutralColor: "#ffffff",
            highKeyColors: ["#e0e0e0", "#1a1a1a"],
        },
    },
    {
        name: ColorSchemeName.RdYlBu,
        displayName: "Red-Yellow-Blue",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#a50026", "#d73027", "#fdae61"],
            neutralColor: "#ffffbf",
            highKeyColors: ["#e0f3f8", "#abd9e9", "#313695"],
        },
    },
    {
        name: ColorSchemeName.Spectral,
        displayName: "Spectral colors",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#9e0142", "#d53e4f", "#fdae61"],
            neutralColor: "#ffffbf",
            highKeyColors: [
                "#e6f598",
                "#abdda4",
                "#66c2a5",
                "#3288bd",
                "#5e4fa2",
            ],
        },
    },
    {
        name: ColorSchemeName.RdYlGn,
        displayName: "Red-Yellow-Green",
        ramp: {
            type: "diverging",
            lowKeyColors: ["#a50026", "#d73027", "#fee08b"],
            neutralColor: "#ffffbf",
            highKeyColors: ["#a6d96a", "#1a9850", "#006837"],
        },
    },
    // Perceptual color scales from matplotlib
    {
        name: ColorSchemeName.Viridis,
        displayName: "Viridis",
        ramp: {
            type: "fullRange",
            keyColors: ["#440154", "#472f7d", "#22a884", "#7ad151", "#fde725"],
        },
    },
    {
        name: ColorSchemeName.Magma,
        displayName: "Magma",
        ramp: {
            type: "fullRange",
            keyColors: [
                "#000004",
                "#0b0924",
                "#3b0f70",
                "#a8327d",
                "#de4968",
                "#fe9f6d",
                "#fcfdbf",
            ],
        },
    },
    {
        name: ColorSchemeName.Plasma,
        displayName: "Plasma",
        ramp: {
            type: "fullRange",
            keyColors: ["#0d0887", "#6a00a8", "#b12a90", "#ed7953", "#f0f921"],
        },
    },
    {
        name: ColorSchemeName.Inferno,
        displayName: "Inferno",
        ramp: {
            type: "fullRange",
            keyColors: [
                "#000004",
                "#0c0826",
                "#420a68",
                "#c73e4c",
                "#fca50a",
                "#f2e661",
                "#fcffa4",
            ],
        },
    },
    // Shades of OWID colors
    {
        name: ColorSchemeName.SingleColorGradientDenim,
        displayName: "Single color gradient: Denim",
        ramp: {
            type: "darkToLight",
            keyColors: ["#00173e", "#3a5484", "#b2ccff"],
        },
    },
    {
        name: ColorSchemeName.SingleColorGradientTeal,
        displayName: "Single color gradient: Teal",
        ramp: {
            type: "darkToLight",
            keyColors: ["#002926", "#339f98", "#86ebe3"],
        },
    },
    {
        name: ColorSchemeName.SingleColorGradientPurple,
        displayName: "Single color gradient: Purple",
        ramp: {
            type: "darkToLight",
            keyColors: ["#3d1161", "#542777", "#ffd1ff"],
        },
    },
    {
        name: ColorSchemeName.SingleColorGradientDustyCoral,
        displayName: "Single color gradient: DustyCoral",
        ramp: {
            type: "darkToLight",
            keyColors: ["#580014", "#a53c4e", "#ffb8c9"],
        },
    },
    {
        name: ColorSchemeName.SingleColorGradientDarkCopper,
        displayName: "Single color gradient: DarkCopper",
        ramp: {
            type: "darkToLight",
            keyColors: ["#390000", "#823d21", "#ffb285"],
        },
    },
]
