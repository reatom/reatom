/** A flower head around the origin, radius 27. */
export const Flower = ({
  petals,
  color,
}: {
  petals: number
  color: string
}) => (
  <svg:g class="flower">
    {Array.from({ length: petals }, (_, i) => (
      <svg:g transform={`rotate(${(i * 360) / petals})`}>
        <svg:ellipse
          cy="-14.500"
          rx={Math.min(10, 68 / petals)}
          ry="13.500"
          fill={color}
        />
        {i % 2 === 0 && (
          <svg:ellipse
            cy="-14.500"
            rx={Math.min(10, 68 / petals)}
            ry="13.500"
            fill="#fff"
            opacity=".24"
          />
        )}
      </svg:g>
    ))}
    <svg:circle r="8.500" fill="#fff3cf" />
    <svg:circle r="4.500" fill="#e2a33c" />
  </svg:g>
)
