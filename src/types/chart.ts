
export type DrawingType = 'trendline' | 'horizontal_line' | 'fibonacci';

export interface Point {
    time: string | number;
    price: number;
}

export interface DrawingBase {
    id: string;
    type: DrawingType;
    visible: boolean;
}

export interface Trendline extends DrawingBase {
    type: 'trendline';
    start: Point;
    end: Point;
}

export interface HorizontalLine extends DrawingBase {
    type: 'horizontal_line';
    price: number;
}

export interface Fibonacci extends DrawingBase {
    type: 'fibonacci';
    start: Point;
    end: Point;
}

export type Drawing = Trendline | HorizontalLine | Fibonacci;
