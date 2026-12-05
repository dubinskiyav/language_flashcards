import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { fetchImage } from '../api/files';
import { fileKeys } from '../api/queryKeys';

interface CardImageProps {
  /** Изображение карточки; null — рисовать нечего. */
  fileId: string | null;
  /** Подпись для незрячих: термин карточки или общий текст. */
  alt: string;
  /** Дополнительный класс на `<img>`: размеры задаёт место показа. */
  className?: string;
  /** Что показать, пока байты в пути (скелетон нужного размера). */
  placeholder?: ReactNode;
  /**
   * Растянуть размытую копию изображения на всё отведённое место. Нужно там,
   * где картинка показывается целиком: иначе по краям остались бы поля.
   */
  backdrop?: boolean;
}

/**
 * Изображение карточки.
 *
 * Байты лежат в базе за авторизацией, поэтому `<img src>` с прямым адресом не
 * подходит: сначала `GET /files/:fileId` с токеном, затем `blob:`-адрес.
 * Байты неизменяемы, так что кэш держим бессрочно — новый `fileId` всегда
 * означает новую запись в кэше.
 */
export function CardImage({ fileId, alt, className, placeholder, backdrop }: CardImageProps) {
  if (fileId === null) {
    return null;
  }

  return (
    <CardImageContent
      key={fileId}
      fileId={fileId}
      alt={alt}
      className={className}
      placeholder={placeholder}
      backdrop={backdrop}
    />
  );
}

interface CardImageContentProps {
  fileId: string;
  alt: string;
  className?: string;
  placeholder?: ReactNode;
  backdrop?: boolean;
}

function CardImageContent({
  fileId,
  alt,
  className,
  placeholder,
  backdrop = false,
}: CardImageContentProps) {
  const { data, isError } = useQuery({
    queryKey: fileKeys.content(fileId),
    queryFn: () => fetchImage(fileId),
    // Содержимое `fileId` не меняется, поэтому перезапрашивать нечего.
    staleTime: Infinity,
    // Полчаса после ухода с экрана: возврат к модулю не дёргает сеть повторно,
    // но и `Blob` не висит в памяти до перезагрузки страницы.
    gcTime: 30 * 60 * 1000,
    // 404 и 403 не пройдут: файл удалён или чужой — повторять бессмысленно.
    retry: false,
  });
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (data === undefined) {
      setUrl(null);

      return;
    }

    const objectUrl = URL.createObjectURL(data);
    setUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [data]);

  // Пока байты в пути, вместо пустого места можно показать подложку: без неё
  // карточка выглядела бы сломанной. Ошибку не маскируем — подложка,
  // оставшаяся навсегда, только путает.
  if (url === null) {
    return isError ? null : (placeholder ?? null);
  }

  const image = (
    <img
      className={className === undefined ? 'card-image' : `card-image ${className}`}
      src={url}
      alt={alt}
      draggable={false}
    />
  );

  if (!backdrop) {
    return image;
  }

  // Размытая копия лежит под картинкой и закрывает поля по краям. Подпись у
  // неё пустая: это декорация, читать её незрячим незачем.
  return (
    <span className="card-image-backdrop">
      <img
        className="card-image-backdrop-layer"
        src={url}
        alt=""
        aria-hidden="true"
        draggable={false}
      />
      {image}
    </span>
  );
}
