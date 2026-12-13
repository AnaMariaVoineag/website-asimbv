using Backend.Api;
using Backend.Security;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers.Admin;

[ApiController]
[Route("api/admin/uploads")]
[RequireAdmin]
public class AdminUploadsController : ControllerBase
{
    private const long RequestLimit = UploadStorage.MaxFileBytes + 64 * 1024;

    private readonly UploadStorage _storage;

    public AdminUploadsController(UploadStorage storage)
    {
        _storage = storage;
    }

    // POST api/admin/uploads/events | api/admin/uploads/partners | api/admin/uploads/campaigns  (multipart/form-data, field "file")
    // -> 201 { url } with Location = the image's address, to put in an event's images or a partner's logo.
    [HttpPost("{folder}")]
    [RequestSizeLimit(RequestLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = RequestLimit)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status413PayloadTooLarge, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status415UnsupportedMediaType, "application/problem+json")]
    public async Task<IActionResult> Upload(string folder, IFormFile? file)
    {
        if (!UploadStorage.Folders.Contains(folder))
            return this.NotFoundProblem("Folder de încărcare inexistent.");

        if (file is null || file.Length == 0)
            return this.Invalid("file", "Niciun fișier nu a fost încărcat.");

        if (file.Length > UploadStorage.MaxFileBytes)
            return this.ProblemResult(StatusCodes.Status413PayloadTooLarge, ProblemCodes.PayloadTooLarge,
                $"Imaginea poate avea cel mult {UploadStorage.MaxFileBytes / (1024 * 1024)} MB.");

        var header = new byte[12];
        int read;
        await using (var probe = file.OpenReadStream())
        {
            read = await probe.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false);
        }

        var extension = UploadStorage.DetectExtension(header.AsSpan(0, read));
        if (extension is null)
            return this.ProblemResult(StatusCodes.Status415UnsupportedMediaType, ProblemCodes.UnsupportedMediaType,
                "Sunt acceptate doar imagini PNG, JPG, WEBP sau GIF.");

        // The name is generated, never taken from the upload, so it can't escape the folder or collide.
        var fileName = $"{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid():N}{extension}";
        var path = Path.Combine(_storage.RootPath, folder, fileName);

        await using (var target = new FileStream(path, FileMode.CreateNew, FileAccess.Write))
        {
            await file.CopyToAsync(target);
        }

        var url = $"{UploadStorage.RequestPath}/{folder}/{fileName}";
        return Created(url, new { url });
    }
}
